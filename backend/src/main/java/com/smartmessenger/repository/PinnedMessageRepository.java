package com.smartmessenger.repository;

import com.smartmessenger.model.PinnedMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface PinnedMessageRepository extends JpaRepository<PinnedMessage, Long> {
    boolean existsByMessageId(Long messageId);
    void deleteByMessageId(Long messageId);

    @Query("SELECT p FROM PinnedMessage p JOIN FETCH p.message m WHERE m.conversation.id = :id AND m.deleted = false ORDER BY p.pinnedAt DESC")
    List<PinnedMessage> visible(@Param("id") Long conversationId);
}
