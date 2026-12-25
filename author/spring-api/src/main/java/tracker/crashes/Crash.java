package tracker.crashes;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Отчёт о сбое, который прислала страница. Прислать его может кто угодно, поэтому у всего есть предел. */
record Crash(@NotBlank @Size(max = 300) String message, @Size(max = 4000) String stack, @Size(max = 200) String where, @Size(max = 20) String release) {}
