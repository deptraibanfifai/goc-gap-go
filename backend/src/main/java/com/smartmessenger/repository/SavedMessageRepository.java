package com.smartmessenger.repository;

import com.smartmessenger.model.SavedMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SavedMessageRepository extends JpaRepository<SavedMessage, Long> {
    boolean existsByUserIdAndMessageId(Long userId, Long messageId);
    void deleteByUserIdAndMessageId(Long userId, Long messageId);

    @Query("SELECT s FROM SavedMessage s JOIN FETCH s.message m JOIN FETCH m.conversation c " +
            "WHERE s.user.id = :actor AND m.deleted = false " +
            "AND EXISTS (SELECT cm.id FROM ConversationMember cm WHERE cm.conversation = c AND cm.user.id = :actor) " +
            "ORDER BY s.savedAt DESC, s.id DESC")
    List<SavedMessage> findVisible(@Param("actor") Long actor, Pageable pageable);

    @Query("SELECT s.message.id FROM SavedMessage s WHERE s.user.id = :actor " +
            "AND s.message.conversation.id = :conversationId AND s.message.deleted = false")
    List<Long> findMessageIds(@Param("actor") Long actor, @Param("conversationId") Long conversationId);
}
