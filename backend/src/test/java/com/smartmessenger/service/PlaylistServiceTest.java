package com.smartmessenger.service;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PlaylistServiceTest {
    @Mock PlaylistTrackRepository tracks;
    @Mock PlaylistVoteRepository votes;
    @Mock ConversationRepository conversations;
    @Mock ConversationMemberRepository members;
    @Mock UserRepository users;
    @Mock ChatService chats;
    @InjectMocks PlaylistService service;

    void group() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(
                Conversation.builder().id(10L).type(ConversationType.GROUP).build()));
    }

    PlaylistTrack track() {
        return PlaylistTrack.builder().id(5L).addedBy(User.builder().id(2L).build()).build();
    }

    @Test
    void nonMemberCannotReadOrChangePlaylist() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.list(10L, 1L));
        assertThrows(ResponseStatusException.class, () -> service.add(10L, 1L, "Song", "https://youtu.be/dQw4w9WgXcQ"));
        assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 5L, true));
        assertThrows(ResponseStatusException.class, () -> service.remove(10L, 1L, 5L));
        verifyNoInteractions(tracks, votes, conversations);
    }

    @Test
    void directConversationsCannotCreatePlaylist() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(
                Conversation.builder().id(10L).type(ConversationType.DIRECT).build()));
        assertThrows(ResponseStatusException.class, () -> service.add(10L, 1L, "Song", "https://youtu.be/dQw4w9WgXcQ"));
        verifyNoInteractions(tracks, votes, users);
    }

    @Test
    void differentUrlsForSameSongDoNotCreateDuplicates() {
        group();
        when(tracks.existsByConversationIdAndUrl(10L, "https://www.youtube.com/watch?v=dQw4w9WgXcQ")).thenReturn(true);
        var error = assertThrows(ResponseStatusException.class,
                () -> service.add(10L, 1L, "Song", "https://youtu.be/dQw4w9WgXcQ?si=tracking"));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(tracks, never()).save(any());
    }

    @Test
    void playlistSizeIsBounded() {
        group();
        when(tracks.countByConversationId(10L)).thenReturn(100L);
        assertThrows(ResponseStatusException.class,
                () -> service.add(10L, 1L, "Song", "https://youtu.be/dQw4w9WgXcQ"));
        verify(tracks, never()).save(any());
    }

    @Test
    void addUsesValidatedLinkAndAuthenticatedUser() {
        group();
        var actor = User.builder().id(1L).build();
        when(users.getReferenceById(1L)).thenReturn(actor);
        service.add(10L, 1L, " Song ", "https://youtu.be/dQw4w9WgXcQ?si=tracking");
        var saved = ArgumentCaptor.forClass(PlaylistTrack.class);
        verify(tracks).save(saved.capture());
        assertEquals("Song", saved.getValue().getTitle());
        assertEquals("https://www.youtube.com/watch?v=dQw4w9WgXcQ", saved.getValue().getUrl());
        assertSame(actor, saved.getValue().getAddedBy());
    }

    @Test
    void repeatedVoteDoesNotAddAnotherVote() {
        group();
        when(tracks.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(track()));
        when(votes.existsByTrackIdAndUserId(5L, 1L)).thenReturn(true);
        service.vote(10L, 1L, 5L, true);
        verify(votes, never()).save(any());
    }

    @Test
    void voteCannotTargetTrackFromAnotherGroup() {
        group();
        assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 99L, true));
        verifyNoInteractions(votes);
    }

    @Test
    void unvoteIsAlwaysScopedToAuthenticatedUser() {
        group();
        when(tracks.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(track()));
        service.vote(10L, 1L, 5L, false);
        verify(votes).deleteByTrackIdAndUserId(5L, 1L);
    }

    @Test
    void ordinaryMemberCannotDeleteSomeoneElsesTrack() {
        group();
        when(tracks.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(track()));
        assertThrows(ResponseStatusException.class, () -> service.remove(10L, 1L, 5L));
        verify(tracks, never()).delete(any());
    }

    @Test
    void groupOwnerCanDeleteTrack() {
        group();
        var track = track();
        when(tracks.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(track));
        when(members.findByConversationIdAndUserId(10L, 1L)).thenReturn(Optional.of(
                ConversationMember.builder().role(MemberRole.OWNER).build()));
        service.remove(10L, 1L, 5L);
        verify(tracks).delete(track);
    }
}
