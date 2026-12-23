package com.smartmessenger.repository;

import com.smartmessenger.model.PlaylistTrack;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface PlaylistTrackRepository extends JpaRepository<PlaylistTrack, Long> {
    @Query("SELECT t FROM PlaylistTrack t JOIN FETCH t.addedBy WHERE t.conversation.id = :id ORDER BY t.createdAt DESC, t.id DESC")
    List<PlaylistTrack> list(@Param("id") Long id, Pageable pageable);
    Optional<PlaylistTrack> findByIdAndConversationId(Long id, Long conversationId);
    boolean existsByConversationIdAndUrl(Long conversationId, String url);
    long countByConversationId(Long conversationId);
}
