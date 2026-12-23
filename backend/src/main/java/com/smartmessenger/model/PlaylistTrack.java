package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.time.LocalDateTime;

@Entity
@Table(name = "playlist_tracks", uniqueConstraints = @UniqueConstraint(columnNames = {"conversation_id", "url"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PlaylistTrack {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Conversation conversation;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "added_by_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private User addedBy;
    @Column(nullable = false, length = 120)
    private String title;
    @Column(nullable = false, length = 200)
    private String url;
    @Column(nullable = false, length = 12)
    private String provider;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
