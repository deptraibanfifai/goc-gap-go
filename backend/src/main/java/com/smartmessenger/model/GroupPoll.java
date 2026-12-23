package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "group_polls")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class GroupPoll {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Conversation conversation;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "creator_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private User creator;
    @Column(nullable = false, length = 200)
    private String question;
    @Column(name = "options_json", nullable = false, columnDefinition = "TEXT")
    private String optionsJson;
    @Column(nullable = false)
    private boolean closed;
}
