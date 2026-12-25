package tracker.problems;

import java.util.LinkedHashMap;
import java.util.Map;

/** Отказ по правилам, для которых мало аннотаций: занятое название, удалённый шаг. */
public class InvalidFields extends RuntimeException {
    private final Map<String, String> fields;

    public InvalidFields(Map<String, String> fields) {
        super("Проверьте поля.");
        this.fields = new LinkedHashMap<>(fields);
    }

    public InvalidFields(String field, String message) { this(Map.of(field, message)); }

    public Map<String, String> fields() { return fields; }
}
