import com.google.gson.*;
import com.google.gson.reflect.TypeToken;
import com.sun.net.httpserver.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.text.Collator;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

/**
 * Учебный сервер курса: заявки, их шаги, закупка, вход, файлы и отчёт. Только JDK и Gson.
 * Данные живут в памяти до остановки. Договор описан в README.md, «пульт» — на http://127.0.0.1:8080.
 */
public class IssueApi {
    record Issue(String id, String title, String description, String status, String priority, String createdAt) {}
    record User(String login, String name, String role) {}
    record Session(User user, String csrf) {}
    record StoredFile(String id, String name, String type, long size, String createdAt, byte[] bytes) {}
    record Request(String method, String path, Map<String, String> query, Headers headers, HttpExchange exchange) {}
    record Answer(int status, String type, byte[] body, Map<String, List<String>> headers) {}
    record Event(long id, String data) {}
    record Item(String id, String name, int quantity, int price) {}
    record Purchase(String title, List<Item> items) {}
    record Step(String id, String title, Integer minutes, boolean done) {}
    record Lists(Purchase purchase, Map<String, List<Step>> steps) {}

    /** Отказ с договорным телом: { message, fieldErrors }. */
    static class ApiError extends RuntimeException {
        final int status;
        final Map<String, List<String>> fieldErrors;
        ApiError(int status, String message, Map<String, List<String>> fieldErrors) { super(message); this.status = status; this.fieldErrors = fieldErrors; }
        ApiError(int status, String message) { this(status, message, Map.of()); }
    }

    static final Gson JSON = new Gson(), WITH_NULLS = new GsonBuilder().serializeNulls().create();
    static final PrintStream OUT = new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8);
    static final List<String> STATUSES = List.of("OPEN", "IN_PROGRESS", "DONE"), PRIORITIES = List.of("LOW", "MEDIUM", "HIGH");
    static final int MAX_FILE = 5 * 1024 * 1024;
    /** Сколько осталось у поставщика и у отдела. Страница об этом не знает: узнаёт из отказа. */
    static final Map<String, Integer> STOCK = Map.of("монитор", 3, "кабель", 10, "стул", 4);
    static final int BUDGET = 90_000, PURCHASE_LIMIT = 100_000;
    static final Map<String, String> PASSWORDS = Map.of("olga", "olga123", "ivan", "ivan123");
    static final Map<String, User> USERS = Map.of("olga", new User("olga", "Ольга Климова", "ADMIN"), "ivan", new User("ivan", "Иван Серов", "USER"));
    static final Map<String, String> MODES = new LinkedHashMap<>();
    static {
        MODES.put("normal", "Обычный режим");
        MODES.put("slow", "Медленно: каждый ответ через 1,5 секунды");
        MODES.put("random", "Случайная задержка до 2 секунд: ответы обгоняют друг друга");
        MODES.put("flaky", "Каждый второй запрос получает 503");
        MODES.put("error", "Каждый запрос получает 500");
        MODES.put("gateway", "Каждый запрос получает 502 и страницу HTML, как от прокси");
        MODES.put("lost", "Ответ на запись теряется: сервер всё сделал, но связь оборвалась");
        MODES.put("crowded", "Тесно: больше трёх запросов одновременно сервер не берёт, лишние сразу получают 503");
        MODES.put("renamed", "Сервер обновили: в заявках другое имя у даты и новый статус");
    }

    static final Map<String, Issue> issues = new LinkedHashMap<>();
    static final Map<String, StoredFile> files = new LinkedHashMap<>();
    static final Map<String, Session> sessions = new ConcurrentHashMap<>();
    static final AtomicInteger requests = new AtomicInteger();
    static final Semaphore places = new Semaphore(3);
    static final Deque<Event> recent = new ArrayDeque<>();
    static final Set<BlockingQueue<Event>> listeners = ConcurrentHashMap.newKeySet();
    static final Event HANG_UP = new Event(-1, "");
    static final Map<String, List<Step>> steps = new LinkedHashMap<>();
    static Purchase purchase;
    static int lastIssue, lastFile, lastItem, lastStep, colleague;
    static long lastEvent;
    static volatile String mode = "normal";

    public static void main(String[] args) throws IOException {
        reset();
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/", IssueApi::control);
        server.createContext("/api/", IssueApi::handle);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
        OUT.println("API_READY http://127.0.0.1:" + port + " — пульт сервера открывается в браузере по этому же адресу");
    }

    static synchronized void reset() throws IOException {
        issues.clear(); files.clear(); sessions.clear(); mode = "normal"; requests.set(0);
        List<Issue> initial = JSON.fromJson(Files.readString(Path.of("practice/issue-api/issues.json")), new TypeToken<List<Issue>>() {}.getType());
        for (Issue issue : initial) issues.put(issue.id(), issue);
        lastIssue = initial.size(); lastFile = 0; colleague = 0;
        Lists lists = JSON.fromJson(Files.readString(Path.of("practice/issue-api/lists.json")), Lists.class);
        purchase = lists.purchase(); steps.clear(); steps.putAll(lists.steps());
        lastItem = purchase.items().size(); lastStep = steps.values().stream().mapToInt(List::size).sum();
        publish("reset", null);
    }

    // ---------- Путь запроса ----------

    static void handle(HttpExchange exchange) throws IOException {
        long started = System.nanoTime();
        Answer answer;
        try {
            Request request = new Request(exchange.getRequestMethod(), exchange.getRequestURI().getRawPath(), query(exchange.getRequestURI().getRawQuery()), exchange.getRequestHeaders(), exchange);
            obstacles(request.query().getOrDefault("scenario", ""));
            if (request.path().equals("/api/events") && !mode.equals("gateway")) { events(request); return; }
            answer = mode.equals("gateway") ? new Answer(502, "text/html; charset=utf-8", "<html><body><h1>502 Bad Gateway</h1></body></html>".getBytes(StandardCharsets.UTF_8), Map.of()) : route(request);
        } catch (ApiError error) {
            answer = json(error.status, body("message", error.getMessage(), "fieldErrors", error.fieldErrors));
        } catch (IllegalArgumentException | JsonParseException error) {
            answer = json(400, body("message", "Неверный JSON или параметры запроса.", "fieldErrors", Map.of()));
        } catch (Exception error) {
            answer = json(500, body("message", "Ошибка учебного сервера.", "fieldErrors", Map.of()));
        }
        if (mode.equals("renamed") && exchange.getRequestURI().getPath().startsWith("/api/issues") && answer.status() < 300) {
            String text = new String(answer.body(), StandardCharsets.UTF_8).replace("\"createdAt\":", "\"created\":").replace("\"status\":\"OPEN\"", "\"status\":\"NEW\"");
            answer = new Answer(answer.status(), answer.type(), text.getBytes(StandardCharsets.UTF_8), answer.headers());
        }
        // Теряется только ответ о выполненной записи: отказ доходит, как обычно.
        boolean lost = mode.equals("lost") && !exchange.getRequestMethod().equals("GET") && answer.status() < 300;
        if (lost) exchange.close(); else send(exchange, answer);
        String requestId = exchange.getRequestHeaders().getFirst("X-Request-Id");
        OUT.printf("%s %s → %d%s, %d мс%s%n", exchange.getRequestMethod(), URLDecoder.decode(exchange.getRequestURI().toString(), StandardCharsets.UTF_8), answer.status(), lost ? " (ответ потерян)" : "", (System.nanoTime() - started) / 1_000_000, requestId == null ? "" : ", номер " + requestId);
    }

    /** Режим пульта действует на все запросы, ?scenario=… — на один. */
    static void obstacles(String scenario) throws InterruptedException {
        int number = requests.incrementAndGet();
        if (mode.equals("slow") || scenario.equals("slow")) Thread.sleep(1500);
        if (mode.equals("random")) Thread.sleep(ThreadLocalRandom.current().nextInt(2000));
        if (mode.equals("error") || scenario.equals("error")) throw new ApiError(500, "Демонстрационная ошибка сервера.");
        if (mode.equals("flaky") && number % 2 == 0) throw new ApiError(503, "Сервер перегружен. Попробуйте ещё раз.");
        if (mode.equals("crowded")) {
            if (!places.tryAcquire()) throw new ApiError(503, "Сервер занят: он берёт не больше трёх запросов сразу.");
            try { Thread.sleep(400); } finally { places.release(); }
        }
        if (scenario.equals("unauthorized")) throw new ApiError(401, "Войдите, чтобы продолжить.");
        if (scenario.equals("forbidden")) throw new ApiError(403, "Недостаточно прав.");
    }

    static Answer route(Request request) throws IOException {
        String[] path = request.path().substring("/api/".length()).split("/");
        boolean ofIssue = path.length == 3 && path[0].equals("issues") && path[2].equals("steps");
        if (path.length > 2 && !ofIssue) throw new ApiError(404, "Такого адреса в API нет.");
        // Сначала делим, потом расшифровываем: %2F внутри номера — не граница адреса.
        String id = path.length > 1 ? URLDecoder.decode(path[1].replace("+", "%2B"), StandardCharsets.UTF_8) : null;
        if (ofIssue) return steps(request, id);
        return switch (path[0]) {
            case "issues" -> id == null ? issuesCollection(request) : oneIssue(request, id);
            case "titles" -> titleCheck(request);
            case "summary" -> summary(request);
            case "purchase" -> purchase(request);
            case "session" -> session(request);
            case "files" -> id == null ? filesCollection(request) : oneFile(request, id);
            case "reports" -> report(request, id);
            default -> throw new ApiError(404, "Такого адреса в API нет.");
        };
    }

    // ---------- Заявки ----------

    static Answer issuesCollection(Request request) throws IOException {
        return switch (request.method()) {
            case "GET" -> list(request);
            case "POST" -> save(request, null);
            default -> throw notAllowed();
        };
    }

    static synchronized Answer oneIssue(Request request, String id) throws IOException {
        Issue issue = issues.get(id);
        if (issue == null) throw new ApiError(404, "Заявка не найдена.");
        return switch (request.method()) {
            case "GET" -> json(200, issue);
            case "PATCH" -> save(request, issue);
            case "DELETE" -> { issues.remove(id); steps.remove(id); publish("removed", id); yield empty(204); }
            default -> throw notAllowed();
        };
    }

    static synchronized Answer list(Request request) {
        Map<String, String> query = request.query();
        int page = Integer.parseInt(query.getOrDefault("page", "0")), size = Integer.parseInt(query.getOrDefault("size", "10"));
        if (page < 0 || size < 1 || size > 100) throw new IllegalArgumentException("page/size");
        List<Issue> found = query.getOrDefault("scenario", "").equals("empty") ? List.of() : select(query);
        int from = (int) Math.min((long) page * size, found.size()), to = Math.min(from + size, found.size());
        return json(200, body("items", found.subList(from, to), "total", found.size(), "page", page, "size", size));
    }

    static List<Issue> select(Map<String, String> query) {
        String status = query.getOrDefault("status", ""), priority = query.getOrDefault("priority", ""), text = query.getOrDefault("q", "").trim().toLowerCase(Locale.ROOT);
        if (!status.isEmpty() && !STATUSES.contains(status) || !priority.isEmpty() && !PRIORITIES.contains(priority)) throw new IllegalArgumentException("filter");
        String sort = query.getOrDefault("sort", "new"), dir = query.getOrDefault("dir", sort.equals("title") ? "asc" : "desc");
        Comparator<Issue> ascending = switch (sort) {
            case "new", "created" -> Comparator.comparing(Issue::createdAt);
            case "title" -> Comparator.comparing(Issue::title, Collator.getInstance(Locale.of("ru")));
            case "priority" -> Comparator.comparingInt(issue -> PRIORITIES.indexOf(issue.priority()));
            default -> throw new IllegalArgumentException("sort");
        };
        Comparator<Issue> direction = switch (dir) {
            case "asc" -> ascending;
            case "desc" -> ascending.reversed();
            default -> throw new IllegalArgumentException("dir");
        };
        // Равные всегда идут от новых к старым, иначе страницы могли бы повторять одну заявку.
        Comparator<Issue> order = direction.thenComparing(Comparator.comparing(Issue::createdAt).reversed());
        return issues.values().stream()
            .filter(issue -> status.isEmpty() || issue.status().equals(status))
            .filter(issue -> priority.isEmpty() || issue.priority().equals(priority))
            .filter(issue -> (issue.id() + " " + issue.title()).toLowerCase(Locale.ROOT).contains(text))
            .sorted(order).toList();
    }

    /** Создание (old == null) и частичное изменение проверяются одинаково: отсутствие поля в PATCH значит «оставить прежним». */
    static synchronized Answer save(Request request, Issue old) throws IOException {
        JsonObject body = object(request, 16_384);
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (request.query().getOrDefault("scenario", "").equals("validation")) errors.put("title", List.of("Название уже используется в демонстрационном сценарии."));
        String title = text(body, "title", errors), description = text(body, "description", errors), status = text(body, "status", errors), priority = text(body, "priority", errors);
        if (title != null) title = title.trim();
        if (old == null || body.has("title")) {
            if (title == null || title.length() < 3 || title.length() > 120) errors.putIfAbsent("title", List.of("От 3 до 120 символов без пробелов по краям."));
            else if (taken(title, old)) errors.putIfAbsent("title", List.of("Заявка с таким названием уже есть."));
        }
        if (description != null && description.length() > 2000) errors.put("description", List.of("Не более 2000 символов."));
        if ((old == null || body.has("priority")) && !PRIORITIES.contains(Objects.requireNonNullElse(priority, ""))) errors.putIfAbsent("priority", List.of("Выберите LOW, MEDIUM или HIGH."));
        if (body.has("status") && !STATUSES.contains(Objects.requireNonNullElse(status, ""))) errors.putIfAbsent("status", List.of("Выберите OPEN, IN_PROGRESS или DONE."));
        if (!errors.isEmpty()) throw new ApiError(400, "Проверьте поля.", errors);
        Issue saved = old == null
            ? new Issue("ISS-%03d".formatted(++lastIssue), title, Objects.requireNonNullElse(description, ""), "OPEN", priority, Instant.now().toString())
            : new Issue(old.id(), Objects.requireNonNullElse(title, old.title()), Objects.requireNonNullElse(description, old.description()), Objects.requireNonNullElse(status, old.status()), Objects.requireNonNullElse(priority, old.priority()), old.createdAt());
        store(saved, old == null ? "created" : "changed");
        return json(old == null ? 201 : 200, saved);
    }

    static synchronized void store(Issue issue, String kind) {
        issues.put(issue.id(), issue);
        publish(kind, issue.id());
    }

    static synchronized boolean taken(String title, Issue except) {
        return issues.values().stream().anyMatch(issue -> (except == null || !issue.id().equals(except.id())) && issue.title().equalsIgnoreCase(title.trim()));
    }

    static Answer titleCheck(Request request) {
        if (!request.method().equals("GET")) throw notAllowed();
        Issue except;
        synchronized (IssueApi.class) { except = issues.get(request.query().getOrDefault("except", "")); }
        return json(200, body("taken", taken(request.query().getOrDefault("title", ""), except)));
    }

    static synchronized Answer summary(Request request) {
        if (!request.method().equals("GET")) throw notAllowed();
        Map<String, Object> counts = new LinkedHashMap<>();
        for (String status : STATUSES) counts.put(status, issues.values().stream().filter(issue -> issue.status().equals(status)).count());
        return json(200, counts);
    }

    // ---------- Закупка и шаги заявки ----------

    /** PUT заменяет закупку целиком: строк, которых нет в запросе, больше нет. Строка без номера — новая. */
    static synchronized Answer purchase(Request request) throws IOException {
        if (request.method().equals("GET")) return json(200, purchase);
        if (!request.method().equals("PUT")) throw notAllowed();
        JsonObject body = object(request, 65_536);
        List<JsonObject> rows = rows(body);
        Map<String, List<String>> errors = new LinkedHashMap<>();
        Set<String> known = purchase.items().stream().map(Item::id).collect(Collectors.toSet()), names = new HashSet<>();
        String title = Objects.requireNonNullElse(text(body, "title", errors), "").trim();
        if (title.isEmpty()) errors.putIfAbsent("title", List.of("Напишите, для чего закупка."));
        List<Item> items = new ArrayList<>();
        long total = 0;
        for (int index = 0; index < rows.size(); index++) {
            JsonObject row = rows.get(index);
            // Так же место ошибки назвал бы Spring: items[2].quantity.
            String at = "items[" + index + "].", id = text(row, "id", errors, at), name = Objects.requireNonNullElse(text(row, "name", errors, at), "").trim(), key = name.toLowerCase(Locale.ROOT);
            Integer quantity = whole(row, "quantity", errors, at), price = whole(row, "price", errors, at);
            if (id != null && !known.remove(id)) errors.putIfAbsent(at + "id", List.of("Строки «" + name + "» на сервере уже нет."));
            if (name.isEmpty()) errors.putIfAbsent(at + "name", List.of("Напишите, что купить."));
            else if (!names.add(key)) errors.putIfAbsent(at + "name", List.of("Такая строка уже есть."));
            else if (key.contains("принтер")) errors.putIfAbsent(at + "name", List.of("Принтеры покупает только отдел печати."));
            if (quantity == null || quantity < 1 || quantity > 999) errors.putIfAbsent(at + "quantity", List.of("Количество — от 1 до 999."));
            else if (quantity > STOCK.getOrDefault(key, 999)) errors.put(at + "quantity", List.of("У поставщика осталось только " + STOCK.get(key) + "."));
            if (price == null || price < 0 || price > 1_000_000) errors.putIfAbsent(at + "price", List.of("Цена — от 0 до 1 000 000 ₽."));
            total += (quantity == null ? 0L : quantity) * (price == null ? 0 : price);
            items.add(new Item(id, name, quantity == null ? 0 : quantity, price == null ? 0 : price));
        }
        if (rows.isEmpty()) errors.put("items", List.of("Добавьте хотя бы одну строку."));
        if (total > PURCHASE_LIMIT) errors.put("items", List.of("Закупку дороже 100 000 ₽ сначала согласуют."));
        else if (total > BUDGET) errors.put("budget", List.of("У отдела осталось 90 000 ₽ на этот месяц."));
        if (!errors.isEmpty()) throw new ApiError(400, "Проверьте поля.", errors);
        purchase = new Purchase(title, items.stream().map(item -> item.id() != null ? item : new Item("i-" + ++lastItem, item.name(), item.quantity(), item.price())).toList());
        return json(200, purchase);
    }

    /** Те же правила для шагов заявки. Об изменении узнают все, кто слушает события. */
    static synchronized Answer steps(Request request, String issueId) throws IOException {
        if (!issues.containsKey(issueId)) throw new ApiError(404, "Заявка не найдена.");
        List<Step> old = steps.getOrDefault(issueId, List.of());
        if (request.method().equals("GET")) return stepsOf(old);
        if (!request.method().equals("PUT")) throw notAllowed();
        List<JsonObject> rows = rows(object(request, 65_536));
        Map<String, List<String>> errors = new LinkedHashMap<>();
        Set<String> known = old.stream().map(Step::id).collect(Collectors.toSet());
        List<Step> saved = new ArrayList<>();
        for (int index = 0; index < rows.size(); index++) {
            JsonObject row = rows.get(index);
            String at = "items[" + index + "].", id = text(row, "id", errors, at), title = Objects.requireNonNullElse(text(row, "title", errors, at), "").trim();
            Integer minutes = whole(row, "minutes", errors, at);
            boolean done = row.get("done") instanceof JsonPrimitive value && value.isBoolean() && value.getAsBoolean();
            if (id != null && !known.remove(id)) errors.putIfAbsent(at + "id", List.of("Шаг «" + title + "» уже удалил кто-то другой."));
            if (title.isEmpty() || title.length() > 200) errors.putIfAbsent(at + "title", List.of("От 1 до 200 символов."));
            if (minutes != null && minutes < 1) errors.put(at + "minutes", List.of("Хотя бы одна минута."));
            if (minutes != null && minutes > 480) errors.put(at + "minutes", List.of("Шаг длиннее рабочего дня. Разбейте его на части."));
            saved.add(new Step(id, title, minutes, done));
        }
        if (rows.size() > 30) errors.put("items", List.of("Не больше 30 шагов в одной заявке."));
        if (!errors.isEmpty()) throw new ApiError(400, "Проверьте поля.", errors);
        steps.put(issueId, saved.stream().map(step -> step.id() != null ? step : new Step("s-" + ++lastStep, step.title(), step.minutes(), step.done())).toList());
        publish("changed", issueId);
        return stepsOf(steps.get(issueId));
    }

    static Answer stepsOf(List<Step> list) { return new Answer(200, "application/json; charset=utf-8", WITH_NULLS.toJson(body("items", list)).getBytes(StandardCharsets.UTF_8), Map.of()); }

    static List<JsonObject> rows(JsonObject body) {
        if (!(body.get("items") instanceof JsonArray items)) throw new IllegalArgumentException("items");
        List<JsonObject> rows = new ArrayList<>();
        for (JsonElement row : items) {
            if (!row.isJsonObject()) throw new IllegalArgumentException("row");
            rows.add(row.getAsJsonObject());
        }
        return rows;
    }

    // ---------- События ----------

    /** Сообщает всем, кто слушает: на сервере что-то изменилось. Событие называет заявку, но не пересказывает её. */
    static synchronized void publish(String kind, String issueId) {
        Event event = new Event(++lastEvent, JSON.toJson(body("kind", kind, "id", issueId)));
        recent.addLast(event);
        if (recent.size() > 100) recent.removeFirst();
        for (BlockingQueue<Event> listener : listeners) listener.add(event);
    }

    /** Ответ, который не заканчивается: поток запроса ждёт событий и дописывает их в открытое соединение. */
    static void events(Request request) throws IOException, InterruptedException {
        if (!request.method().equals("GET")) throw notAllowed();
        BlockingQueue<Event> mine = new LinkedBlockingQueue<>();
        synchronized (IssueApi.class) {
            // После обрыва браузер сам присылает номер последнего события, которое получил.
            long seen = Long.parseLong(Objects.requireNonNullElse(request.headers().getFirst("Last-Event-ID"), String.valueOf(lastEvent)));
            recent.stream().filter(event -> event.id() > seen).forEach(mine::add);
            listeners.add(mine);
        }
        OUT.println("GET /api/events: соединение открыто, слушают " + listeners.size());
        Headers headers = request.exchange().getResponseHeaders();
        headers.set("Content-Type", "text/event-stream; charset=utf-8");
        headers.set("Cache-Control", "no-store");
        try (HttpExchange exchange = request.exchange()) {
            exchange.sendResponseHeaders(200, 0);
            OutputStream output = exchange.getResponseBody();
            for (String text = "retry: 1000\n\n"; text != null; ) {
                output.write(text.getBytes(StandardCharsets.UTF_8));
                output.flush();
                Event event = mine.poll(5, TimeUnit.SECONDS);
                // Без ping клиент не отличит тишину от обрыва, сервер не узнает, что клиент ушёл, а посредник закроет молчащее соединение.
                if (event == null) text = "event: ping\ndata: ok\n\n";
                else text = event == HANG_UP ? null : "id: %d\nevent: issue\ndata: %s\n\n".formatted(event.id(), event.data());
            }
        } catch (IOException gone) { /* клиент ушёл сам */ } finally {
            listeners.remove(mine);
            OUT.println("GET /api/events: соединение закрыто, слушают " + listeners.size());
        }
    }

    /** Кнопки пульта: заявку создаёт или меняет кто-то другой. */
    static synchronized void colleague(String action) {
        if (action.equals("create")) {
            int number = ++lastIssue;
            store(new Issue("ISS-%03d".formatted(number), "Заявка от коллеги " + number, "", "OPEN", PRIORITIES.get(number % 3), Instant.now().toString()), "created");
            return;
        }
        if (action.equals("steps")) {
            // Отмечает следующий шаг первой заявки с шагами. Все сделаны — добавляет ещё один.
            Map.Entry<String, List<Step>> first = steps.entrySet().stream().filter(entry -> !entry.getValue().isEmpty()).findFirst().orElse(null);
            if (first == null) return;
            List<Step> list = new ArrayList<>(first.getValue());
            Step next = list.stream().filter(step -> !step.done()).findFirst().orElse(null);
            if (next != null) list.set(list.indexOf(next), new Step(next.id(), next.title(), next.minutes(), true));
            else list.add(new Step("s-" + ++lastStep, "Шаг от коллеги", 30, false));
            steps.put(first.getKey(), List.copyOf(list));
            publish("changed", first.getKey());
            return;
        }
        List<Issue> newest = select(Map.of()).stream().limit(6).toList();
        for (int left = newest.isEmpty() ? 0 : action.equals("many") ? 20 : 1; left > 0; left--) {
            Issue issue = issues.get(newest.get(colleague++ % newest.size()).id());
            store(new Issue(issue.id(), issue.title(), issue.description(), STATUSES.get((STATUSES.indexOf(issue.status()) + 1) % 3), issue.priority(), issue.createdAt()), "changed");
        }
    }

    // ---------- Вход ----------

    static Answer session(Request request) throws IOException {
        switch (request.method()) {
            case "GET" -> { return json(200, signedIn(request).user()); }
            case "POST" -> {
                JsonObject body = object(request, 4096);
                Map<String, List<String>> errors = new LinkedHashMap<>();
                String login = Objects.requireNonNullElse(text(body, "login", errors), ""), password = text(body, "password", errors);
                if (!errors.isEmpty()) throw new ApiError(400, "Проверьте поля.", errors);
                if (!PASSWORDS.containsKey(login) || !PASSWORDS.get(login).equals(password)) throw new ApiError(401, "Неверный логин или пароль.");
                String key = UUID.randomUUID().toString(), csrf = UUID.randomUUID().toString();
                sessions.put(key, new Session(USERS.get(login), csrf));
                // Ключ сессии страница прочитать не может, а метку от подделки — должна: Angular вернёт её в заголовке.
                return cookies(json(200, USERS.get(login)), "SESSION=" + key + "; Path=/; HttpOnly; SameSite=Lax", "XSRF-TOKEN=" + csrf + "; Path=/; SameSite=Lax");
            }
            case "DELETE" -> {
                protectedWrite(request);
                sessions.remove(cookie(request, "SESSION"));
                return cookies(empty(204), "SESSION=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax", "XSRF-TOKEN=; Path=/; Max-Age=0; SameSite=Lax");
            }
            default -> throw notAllowed();
        }
    }

    static Session signedIn(Request request) {
        Session session = sessions.get(cookie(request, "SESSION"));
        if (session == null) throw new ApiError(401, "Войдите, чтобы продолжить.");
        return session;
    }

    /** Браузер прикладывает cookie сам, даже если форму отправил чужой сайт. Прочитать метку и положить её в заголовок чужой сайт не может. */
    static Session protectedWrite(Request request) {
        Session session = signedIn(request);
        if (!session.csrf().equals(request.headers().getFirst("X-XSRF-TOKEN"))) throw new ApiError(403, "Нет верного заголовка X-XSRF-TOKEN.");
        return session;
    }

    static String cookie(Request request, String name) {
        String header = Objects.requireNonNullElse(request.headers().getFirst("Cookie"), "");
        return Arrays.stream(header.split(";\\s*")).filter(pair -> pair.startsWith(name + "=")).map(pair -> pair.substring(name.length() + 1)).findFirst().orElse("");
    }

    // ---------- Файлы и отчёт ----------

    static Answer filesCollection(Request request) throws IOException {
        if (request.method().equals("GET")) {
            signedIn(request);
            synchronized (IssueApi.class) { return json(200, files.values().stream().map(IssueApi::described).toList()); }
        }
        if (!request.method().equals("POST")) throw notAllowed();
        // Тело дочитывается до конца, даже если ответом будет отказ: иначе браузер увидит обрыв вместо причины.
        byte[] body = slowly(request.exchange().getRequestBody());
        protectedWrite(request);
        StoredFile file = uploaded(Objects.requireNonNullElse(request.headers().getFirst("Content-Type"), ""), body);
        if (file.size() == 0) throw new ApiError(400, "Проверьте поля.", Map.of("file", List.of("Файл пустой.")));
        if (file.size() > MAX_FILE) throw new ApiError(413, "Файл больше 5 МБ.");
        synchronized (IssueApi.class) { files.put(file.id(), file); }
        return json(201, described(file));
    }

    static synchronized Answer oneFile(Request request, String id) {
        if (request.method().equals("DELETE")) protectedWrite(request); else signedIn(request);
        StoredFile file = files.get(id);
        if (file == null) throw new ApiError(404, "Файл не найден.");
        return switch (request.method()) {
            case "GET" -> download(file.name(), file.type(), file.bytes());
            case "DELETE" -> { files.remove(id); yield empty(204); }
            default -> throw notAllowed();
        };
    }

    static synchronized Answer report(Request request, String name) {
        if (!"issues.csv".equals(name)) throw new ApiError(404, "Такого отчёта нет.");
        if (!request.method().equals("GET")) throw notAllowed();
        if (!signedIn(request).user().role().equals("ADMIN")) throw new ApiError(403, "Отчёт доступен только администратору.");
        String rows = select(request.query()).stream().map(issue -> String.join(";", issue.id(), "\"" + issue.title().replace("\"", "\"\"") + "\"", issue.status(), issue.priority(), issue.createdAt())).collect(Collectors.joining("\r\n"));
        // Метка \uFEFF в начале подсказывает Excel кодировку UTF-8.
        return download("Заявки.csv", "text/csv; charset=utf-8", ("\uFEFFНомер;Название;Статус;Приоритет;Создана\r\n" + rows + "\r\n").getBytes(StandardCharsets.UTF_8));
    }

    static Answer download(String name, String type, byte[] bytes) {
        String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8).replace("+", "%20");
        return new Answer(200, type, bytes, Map.of("Content-Disposition", List.of("attachment; filename*=UTF-8''" + encoded)));
    }

    static Map<String, Object> described(StoredFile file) { return body("id", file.id(), "name", file.name(), "type", file.type(), "size", file.size(), "createdAt", file.createdAt()); }

    /** multipart/form-data: части разделены строкой из заголовка Content-Type, у каждой свои заголовки. */
    static synchronized StoredFile uploaded(String contentType, byte[] body) {
        int at = contentType.indexOf("boundary=");
        if (!contentType.startsWith("multipart/form-data") || at < 0) throw new ApiError(415, "Файл отправляют как multipart/form-data.");
        String boundary = "--" + contentType.substring(at + "boundary=".length()).replace("\"", "");
        // ISO_8859_1 сохраняет каждый байт, поэтому содержимое файла не портится.
        for (String part : new String(body, StandardCharsets.ISO_8859_1).split(java.util.regex.Pattern.quote(boundary))) {
            int border = part.indexOf("\r\n\r\n");
            if (border < 0 || !part.substring(0, border).contains("name=\"file\"")) continue;
            String headers = part.substring(0, border);
            byte[] bytes = part.substring(border + 4, part.length() - 2).getBytes(StandardCharsets.ISO_8859_1);
            String name = new String(between(headers, "filename=\"", "\"").getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8);
            String type = headers.contains("Content-Type: ") ? between(headers + "\r\n", "Content-Type: ", "\r\n") : "application/octet-stream";
            return new StoredFile("FILE-%d".formatted(++lastFile), name.isEmpty() ? "без имени" : name, type, bytes.length, Instant.now().toString(), bytes);
        }
        throw new ApiError(400, "Проверьте поля.", Map.of("file", List.of("Выберите файл.")));
    }

    static String between(String text, String start, String end) {
        int from = text.indexOf(start);
        return from < 0 ? "" : text.substring(from + start.length(), text.indexOf(end, from + start.length()));
    }

    /** В медленном режиме читает понемногу: тогда виден ход отправки. */
    static byte[] slowly(InputStream input) throws IOException {
        ByteArrayOutputStream result = new ByteArrayOutputStream();
        byte[] piece = new byte[64 * 1024];
        for (int count; (count = input.read(piece)) >= 0; ) {
            if (result.size() <= MAX_FILE * 2) result.write(piece, 0, count);
            if (mode.equals("slow")) try { Thread.sleep(40); } catch (InterruptedException error) { throw new IOException(error); }
        }
        return result.toByteArray();
    }

    // ---------- Пульт ----------

    static void control(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        if (exchange.getRequestMethod().equals("POST")) {
            String form = new String(exchange.getRequestBody().readNBytes(1000), StandardCharsets.UTF_8);
            if (path.equals("/reset")) reset();
            if (path.equals("/expire")) sessions.clear();
            if (path.equals("/colleague")) colleague(form.replace("do=", ""));
            if (path.equals("/hang-up")) for (BlockingQueue<Event> listener : listeners) listener.add(HANG_UP);
            if (path.equals("/mode") && MODES.containsKey(form.replace("mode=", ""))) { mode = form.replace("mode=", ""); requests.set(0); }
            OUT.println("Пульт: " + switch (path) {
                case "/mode" -> MODES.get(mode);
                case "/reset" -> "начальные данные";
                case "/expire" -> "сессии завершены";
                case "/colleague" -> "коллега меняет заявки";
                case "/hang-up" -> "соединения с событиями оборваны";
                default -> "такого действия нет";
            });
            exchange.getResponseHeaders().set("Location", "/");
            exchange.sendResponseHeaders(303, -1); exchange.close(); return;
        }
        if (!path.equals("/")) { send(exchange, new Answer(404, "text/plain; charset=utf-8", "Такой страницы нет.".getBytes(StandardCharsets.UTF_8), Map.of())); return; }
        String buttons = MODES.entrySet().stream().map(entry -> "<button name=\"mode\" value=\"" + entry.getKey() + "\"" + (entry.getKey().equals(mode) ? " aria-current=\"true\"" : "") + ">" + entry.getValue() + "</button>").collect(Collectors.joining());
        String html = """
            <!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Пульт учебного сервера</title>
            <style>body{font:17px/1.5 system-ui;max-width:620px;margin:40px auto;padding:0 16px;color:#1f3029}button{display:block;width:100%%;margin:8px 0;padding:11px 14px;font:inherit;text-align:left;border:1px solid #b9cabf;border-radius:8px;background:#fff;cursor:pointer}button[aria-current]{background:#dff0e4;border-color:#2c7a4b;font-weight:600}</style>
            <h1>Пульт учебного сервера</h1><p>Выберите, как сервер отвечает. Режим действует на все запросы сразу, код приложения менять не нужно.</p>
            <form method="post" action="/mode">%s</form>
            <h2>Коллега</h2><p>События слушают: %d.</p><form method="post" action="/colleague"><button name="do" value="create">Коллега создал заявку</button><button name="do" value="change">Коллега изменил статус одной из новых заявок</button><button name="do" value="many">Коллега загрузил двадцать правок сразу</button><button name="do" value="steps">Коллега отметил шаг в заявке ISS-032</button></form><form method="post" action="/hang-up"><button>Оборвать соединения с событиями</button></form>
            <h2>Действия</h2><form method="post" action="/expire"><button>Завершить все сессии: следующий запрос получит 401</button></form><form method="post" action="/reset"><button>Вернуть начальные данные</button></form></html>""".formatted(buttons, listeners.size());
        send(exchange, new Answer(200, "text/html; charset=utf-8", html.getBytes(StandardCharsets.UTF_8), Map.of()));
    }

    // ---------- Мелочи ----------

    static ApiError notAllowed() { return new ApiError(405, "Метод не поддерживается."); }

    static JsonObject object(Request request, int limit) throws IOException {
        byte[] bytes = request.exchange().getRequestBody().readNBytes(limit + 1);
        if (bytes.length > limit) throw new ApiError(413, "Слишком большой запрос.");
        JsonElement parsed = JsonParser.parseString(new String(bytes, StandardCharsets.UTF_8));
        if (!parsed.isJsonObject()) throw new IllegalArgumentException("object required");
        return parsed.getAsJsonObject();
    }

    static String text(JsonObject body, String key, Map<String, List<String>> errors) {
        if (!body.has(key)) return null;
        if (body.get(key) instanceof JsonPrimitive value && value.isString()) return value.getAsString();
        errors.put(key, List.of("Ожидается строка."));
        return null;
    }

    /** Поле строки списка. null и отсутствие значат одно и то же: значения нет. */
    static String text(JsonObject row, String key, Map<String, List<String>> errors, String at) {
        if (!row.has(key) || row.get(key).isJsonNull()) return null;
        if (row.get(key) instanceof JsonPrimitive value && value.isString()) return value.getAsString();
        errors.put(at + key, List.of("Ожидается строка."));
        return null;
    }

    static Integer whole(JsonObject row, String key, Map<String, List<String>> errors, String at) {
        if (!row.has(key) || row.get(key).isJsonNull()) return null;
        if (row.get(key) instanceof JsonPrimitive value && value.isNumber() && value.getAsDouble() == value.getAsInt()) return value.getAsInt();
        errors.put(at + key, List.of("Ожидается целое число."));
        return null;
    }

    static Map<String, String> query(String raw) {
        Map<String, String> query = new HashMap<>();
        if (raw != null && !raw.isEmpty()) for (String pair : raw.split("&")) {
            String[] parts = pair.split("=", 2);
            query.put(URLDecoder.decode(parts[0], StandardCharsets.UTF_8), parts.length > 1 ? URLDecoder.decode(parts[1], StandardCharsets.UTF_8) : "");
        }
        return query;
    }

    static Map<String, Object> body(Object... pairs) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < pairs.length; index += 2) result.put((String) pairs[index], pairs[index + 1]);
        return result;
    }

    static Answer json(int status, Object value) { return new Answer(status, "application/json; charset=utf-8", JSON.toJson(value).getBytes(StandardCharsets.UTF_8), Map.of()); }
    static Answer empty(int status) { return new Answer(status, null, new byte[0], Map.of()); }
    static Answer cookies(Answer answer, String... values) { return new Answer(answer.status(), answer.type(), answer.body(), Map.of("Set-Cookie", List.of(values))); }

    static void send(HttpExchange exchange, Answer answer) throws IOException {
        Headers headers = exchange.getResponseHeaders();
        if (answer.type() != null) headers.set("Content-Type", answer.type());
        headers.set("Cache-Control", "no-store");
        headers.putAll(answer.headers());
        try (exchange) {
            exchange.sendResponseHeaders(answer.status(), answer.body().length == 0 ? -1 : answer.body().length);
            if (answer.body().length > 0) exchange.getResponseBody().write(answer.body());
        } catch (IOException gone) { OUT.println("Клиент не дождался ответа: " + exchange.getRequestURI().getPath()); }
    }
}
