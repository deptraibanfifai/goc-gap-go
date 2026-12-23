package com.smartmessenger.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PollServiceTest {
    @Mock GroupPollRepository polls;
    @Mock PollVoteRepository votes;
    @Mock ConversationRepository conversations;
    @Mock ConversationMemberRepository members;
    @Mock UserRepository users;
    @Mock ChatService chats;
    @Spy ObjectMapper json = new ObjectMapper();
    @InjectMocks PollService service;
    void group() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(Conversation.builder().id(10L).type(ConversationType.GROUP).build()));
    }
    GroupPoll poll() {
        return GroupPoll.builder().id(5L).creator(User.builder().id(2L).build()).optionsJson("[\"A\",\"B\"]").build();
    }
    @Test void outsidersCannotReadCreateVoteOrClose() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.list(10L, 1L, 0));
        assertThrows(ResponseStatusException.class, () -> service.create(10L, 1L, "Q", List.of("A", "B")));
        assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 5L, 0));
        assertThrows(ResponseStatusException.class, () -> service.close(10L, 1L, 5L));
        verifyNoInteractions(polls, votes, conversations);
    }
    @Test void invalidAndDuplicateOptionsRejected() {
        group();
        for (var options : List.of(List.of("A"), List.of("A", " a "), List.of("", "B"), List.of("A".repeat(81), "B")))
            assertThrows(ResponseStatusException.class, () -> service.create(10L, 1L, "Q", options));
        verify(polls, never()).save(any());
    }
    @Test void wrongGroupCannotBeVotedOrClosed() {
        group();
        assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 5L, 0));
        assertThrows(ResponseStatusException.class, () -> service.close(10L, 1L, 5L));
        verifyNoInteractions(votes);
    }
    @Test void closedPollCannotChangeVote() {
        group(); var poll = poll(); poll.setClosed(true);
        when(polls.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(poll));
        var error = assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 5L, 0));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verifyNoInteractions(votes);
    }
    @Test void changingVoteUpdatesExistingRow() {
        group(); var poll = poll();
        when(polls.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(poll));
        var vote = PollVote.builder().id(8L).poll(poll).optionIndex(0).build();
        when(votes.findByPollIdAndUserId(5L, 1L)).thenReturn(Optional.of(vote));
        service.vote(10L, 1L, 5L, 1);
        service.vote(10L, 1L, 5L, 1);
        assertEquals(1, vote.getOptionIndex());
        verify(votes, times(2)).save(vote);
        verifyNoInteractions(users);
    }
    @Test void invalidIndexRejected() {
        group(); when(polls.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(poll()));
        assertThrows(ResponseStatusException.class, () -> service.vote(10L, 1L, 5L, 2));
        verifyNoInteractions(votes);
    }
    @Test void onlyCreatorOrOwnerMayClose() {
        group(); var poll = poll();
        when(polls.findByIdAndConversationId(5L, 10L)).thenReturn(Optional.of(poll));
        assertThrows(ResponseStatusException.class, () -> service.close(10L, 1L, 5L));
        assertFalse(poll.isClosed());
        when(members.findByConversationIdAndUserId(10L, 1L)).thenReturn(Optional.of(ConversationMember.builder().role(MemberRole.OWNER).build()));
        service.close(10L, 1L, 5L);
        assertTrue(poll.isClosed());
    }
    @Test void directChatRejected() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(Conversation.builder().type(ConversationType.DIRECT).build()));
        assertThrows(ResponseStatusException.class, () -> service.create(10L, 1L, "Q", List.of("A", "B")));
        verifyNoInteractions(polls);
    }
    @Test void creationTrimsAndPersistsAuthenticatedCreator() {
        group(); var user = User.builder().id(1L).build();
        when(users.getReferenceById(1L)).thenReturn(user);
        service.create(10L, 1L, " Q ", List.of(" A ", " B "));
        var captured = ArgumentCaptor.forClass(GroupPoll.class);
        verify(polls).save(captured.capture());
        assertEquals("Q", captured.getValue().getQuestion());
        assertEquals("[\"A\",\"B\"]", captured.getValue().getOptionsJson());
        assertSame(user, captured.getValue().getCreator());
    }
    @Test void readIsBoundedAndRejectsNegativePages() {
        when(conversations.findById(10L)).thenReturn(Optional.of(Conversation.builder().type(ConversationType.GROUP).build()));
        assertThrows(ResponseStatusException.class, () -> service.list(10L, 1L, -1));
        when(polls.list(eq(10L), any())).thenReturn(List.of());
        assertTrue(service.list(10L, 1L, 2).isEmpty());
        verify(polls).list(10L, org.springframework.data.domain.PageRequest.of(2, 20));
        verifyNoInteractions(votes);
    }

}
