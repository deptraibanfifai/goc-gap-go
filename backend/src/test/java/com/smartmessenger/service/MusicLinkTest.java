package com.smartmessenger.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class MusicLinkTest {
    @ParameterizedTest
    @ValueSource(strings = {
            "https://youtu.be/dQw4w9WgXcQ?si=abc",
            "https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=example",
            "https://youtube.com/shorts/dQw4w9WgXcQ",
            "https://www.youtube.com/live/dQw4w9WgXcQ"
    })
    void normalizesYouTubeLinks(String url) {
        assertEquals(new MusicLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "YouTube"), MusicLink.parse(url));
    }

    @Test
    void normalizesSpotifyLinks() {
        assertEquals(new MusicLink("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", "Spotify"),
                MusicLink.parse("https://open.spotify.com/intl-vi/track/4uLU6hMCjMI75M1A2tKUQC?si=tracking"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "", "https://youtu.be", "https://youtu.be/", "https://youtube.com/watch?v=short",
            "http://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)",
            "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ",
            "https://name:password@youtube.com/watch?v=dQw4w9WgXcQ",
            "https://youtube.com:8443/watch?v=dQw4w9WgXcQ",
            "https://open.spotify.com/playlist/4uLU6hMCjMI75M1A2tKUQC",
            "https://youtu.be/dQw4w9WgXcQ\nmore"
    })
    void rejectsInvalidOrUnsupportedLinks(String url) {
        assertThrows(ResponseStatusException.class, () -> MusicLink.parse(url));
    }
}
