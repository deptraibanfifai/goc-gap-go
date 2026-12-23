package com.smartmessenger.repository;

import com.smartmessenger.model.PlaylistVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface PlaylistVoteRepository extends JpaRepository<PlaylistVote, Long> {
    boolean existsByTrackIdAndUserId(Long trackId, Long userId);
    void deleteByTrackIdAndUserId(Long trackId, Long userId);

    interface Summary {
        Long getTrackId();
        Long getVotes();
        Long getVoted();
    }

    @Query("SELECT v.track.id AS trackId, COUNT(v.id) AS votes, " +
            "SUM(CASE WHEN v.user.id = :actor THEN 1 ELSE 0 END) AS voted FROM PlaylistVote v " +
            "WHERE v.track.conversation.id = :conversationId GROUP BY v.track.id")
    List<Summary> summarize(@Param("conversationId") Long conversationId, @Param("actor") Long actor);
}
