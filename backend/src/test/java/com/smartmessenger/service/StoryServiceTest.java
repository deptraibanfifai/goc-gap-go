package com.smartmessenger.service;

import com.smartmessenger.model.Friendship;
import com.smartmessenger.model.FriendshipStatus;
import com.smartmessenger.model.Story;
import com.smartmessenger.model.User;
import com.smartmessenger.repository.FriendshipRepository;
import com.smartmessenger.repository.StoryRepository;
import com.smartmessenger.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StoryServiceTest {
    @Mock StoryRepository storyRepository;
    @Mock UserRepository userRepository;
    @Mock FriendshipRepository friendshipRepository;
    @Mock StoryMediaStorage mediaStorage;

    private StoryService service;

    @BeforeEach
    void setUp() {
        service = new StoryService(storyRepository, userRepository, friendshipRepository, mediaStorage);
    }

    @Test
    void feedIncludesOnlyAcceptedFriendsAndTheCurrentUser() {
        User actor = User.builder().id(1L).build();
        User accepted = User.builder().id(2L).build();
        User pending = User.builder().id(3L).build();
        when(friendshipRepository.findByUserLow_IdOrUserHigh_Id(1L, 1L)).thenReturn(List.of(
                Friendship.builder().userLow(actor).userHigh(accepted).status(FriendshipStatus.ACCEPTED).build(),
                Friendship.builder().userLow(actor).userHigh(pending).status(FriendshipStatus.PENDING).build()));

        service.feed(1L);

        verify(storyRepository).findByOwner_IdInAndExpiresAtAfterOrderByCreatedAtAsc(
                eq(List.of(1L, 2L)), any(LocalDateTime.class));
    }

    @Test
    void nonFriendCannotReadStoryMedia() throws Exception {
        String mediaId = "8d0b2e38-001b-4b6e-a113-975aed1f5671.jpg";
        Story story = Story.builder().id(9L).owner(User.builder().id(2L).build())
                .mediaIds(List.of(mediaId)).expiresAt(LocalDateTime.now().plusHours(1)).build();
        when(storyRepository.findById(9L)).thenReturn(Optional.of(story));
        when(friendshipRepository.existsByUserLow_IdAndUserHigh_IdAndStatus(
                1L, 2L, FriendshipStatus.ACCEPTED)).thenReturn(false);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.readMedia(1L, 9L, mediaId));

        assertEquals(404, error.getStatusCode().value());
        verify(mediaStorage, never()).read(anyLong(), anyString());
    }

    @Test
    void expiredStoryMediaCannotBeRead() throws Exception {
        String mediaId = "8d0b2e38-001b-4b6e-a113-975aed1f5671.jpg";
        Story story = Story.builder().id(9L).owner(User.builder().id(1L).build())
                .mediaIds(List.of(mediaId)).expiresAt(LocalDateTime.now().minusSeconds(1)).build();
        when(storyRepository.findById(9L)).thenReturn(Optional.of(story));

        assertThrows(ResponseStatusException.class, () -> service.readMedia(1L, 9L, mediaId));
        verify(mediaStorage, never()).read(anyLong(), anyString());
    }

    @Test
    void rejectsMoreThanTenImagesBeforeSavingAStory() {
        List<MultipartFile> files = java.util.stream.IntStream.range(0, 11)
                .mapToObj(index -> (MultipartFile) new MockMultipartFile("images", "photo.png", "image/png", new byte[]{1}))
                .toList();

        assertThrows(ResponseStatusException.class, () -> service.create(1L, files, ""));
        verifyNoInteractions(userRepository, storyRepository, mediaStorage);
    }
}
