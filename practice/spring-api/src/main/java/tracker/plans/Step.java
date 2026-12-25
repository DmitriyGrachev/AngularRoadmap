package tracker.plans;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public record Step(@Column(nullable = false) String id, @Column(nullable = false, length = 200) String title, Integer minutes, boolean done) {}
