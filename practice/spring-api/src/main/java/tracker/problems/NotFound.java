package tracker.problems;

/** Того, о чём просят, нет. Текст показывают человеку. */
public class NotFound extends RuntimeException {
    public NotFound(String message) { super(message); }
}
