package tracker.problems;

/** Пока человек правил, запись изменил кто-то другой. current — то, что лежит в базе сейчас. */
public class Conflict extends RuntimeException {
    private final transient Object current;

    public Conflict(Object current) {
        super("Пока вы правили, это изменил кто-то другой.");
        this.current = current;
    }

    public Object current() { return current; }
}
