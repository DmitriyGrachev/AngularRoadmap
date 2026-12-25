package tracker.comments;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface CommentRepository extends JpaRepository<Comment, Long> {
    /** По номеру, а не по времени: в одну миллисекунду могут написать двое. */
    List<Comment> findByIssueIdOrderById(String issue);

    Optional<Comment> findByIdAndIssueId(long id, String issue);

    Optional<Comment> findByCreationKey(String key);

    /** Сколько удалено: 0 — нас опередили. */
    @Modifying
    @Query("delete from Comment c where c.id = :id")
    int erase(long id);
}
