package com.smartmessenger.service;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CommunityServiceTest {
    @Mock CommunityPostRepository posts;
    @Mock CommunityCommentRepository comments;
    @Mock CommunityLikeRepository likes;
    @Mock FriendshipRepository friendships;
    @Mock UserRepository users;
    @Mock CommunityMediaStorage media;
    @Mock MeetingProfileRepository profiles;
    @InjectMocks CommunityService service;

    private User person(long id) {
        return User.builder().id(id).username("u" + id).fullName("Người dùng " + id)
                .role(Role.ROLE_USER).status(UserStatus.ACTIVE).build();
    }

    @Test
    void createsPostWithAuthenticatedAuthorAndTrimmedContent() {
        when(users.findById(1L)).thenReturn(Optional.of(person(1L)));
        when(posts.saveAndFlush(any())).thenAnswer(call -> {
            CommunityPost saved = call.getArgument(0);
            saved.setId(10L);
            return saved;
        });
        var result = service.create(1L, "  Chào cộng đồng  ");
        assertEquals("Chào cộng đồng", result.content());
        assertEquals(1L, result.authorId());
        verify(posts).saveAndFlush(argThat(post -> post.getAuthor().getId().equals(1L)));
    }

    @Test
    void feedIncludesNonfriendsAndEditorialPostsAndRanksRelevantContent() {
        User admin = person(3L); admin.setRole(Role.ROLE_ADMIN);
        when(users.findById(1L)).thenReturn(Optional.of(person(1L)));
        when(profiles.findById(1L)).thenReturn(Optional.of(MeetingProfile.builder().interests("cà phê").build()));
        LocalDateTime recent = LocalDateTime.now().minusMinutes(2);
        var unrelated = CommunityPost.builder().id(11L).author(person(2L)).content("Bài mới").createdAt(recent).build();
        var editorial = CommunityPost.builder().id(10L).author(admin).content("Gợi ý ghép đôi và cà phê")
                .createdAt(recent.minusHours(1)).build();
        when(posts.findAllByOrderByCreatedAtDescIdDesc(any())).thenReturn(List.of(unrelated, editorial));
        var feed = service.feed(1L, 0);
        assertEquals(List.of(10L, 11L), feed.stream().map(item -> item.id()).toList());
    }

    @Test
    void rejectsEmptyPostBeforeWriting() {
        when(users.findById(1L)).thenReturn(Optional.of(person(1L)));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.create(1L, "  "));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verifyNoInteractions(posts);
    }

    @Test
    void blockedMembersCannotCommentOnEachOthersPosts() {
        when(users.findById(1L)).thenReturn(Optional.of(person(1L)));
        when(posts.findById(7L)).thenReturn(Optional.of(CommunityPost.builder().id(7L)
                .author(person(2L)).content("Hello").build()));
        when(friendships.existsByUserLow_IdAndUserHigh_IdAndStatus(1L, 2L, FriendshipStatus.BLOCKED))
                .thenReturn(true);
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.comment(1L, 7L, "Chào"));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verifyNoInteractions(comments);
    }

    @Test
    void onlyAuthorCanDeletePost() {
        when(posts.findById(7L)).thenReturn(Optional.of(CommunityPost.builder().id(7L)
                .author(person(2L)).build()));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.delete(1L, 7L));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(posts, never()).delete(any());
    }

    @Test
    void onlyAuthorCanEditPost() {
        when(posts.findById(7L)).thenReturn(Optional.of(CommunityPost.builder().id(7L)
                .author(person(2L)).content("Bài cũ").build()));
        var error = assertThrows(ResponseStatusException.class, () -> service.edit(1L, 7L, "Bài mới"));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(posts, never()).saveAndFlush(any());
    }

    @Test
    void authorCanEditPostWithoutLosingImage() {
        var post = CommunityPost.builder().id(7L).author(person(2L)).content("Bài cũ")
                .mediaUrl("/api/community/media/example.jpg").mediaType("IMAGE").build();
        when(posts.findById(7L)).thenReturn(Optional.of(post));
        when(posts.saveAndFlush(post)).thenReturn(post);
        var updated = service.edit(2L, 7L, "Bài mới");
        assertEquals("Bài mới", updated.content());
        assertEquals("/api/community/media/example.jpg", updated.mediaUrl());
    }
}
