package com.smartmessenger.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertThrows;

class StoryMediaStorageTest {
    @TempDir Path directory;

    @Test
    void rejectsImagesLargerThanEightMegabytes() {
        var storage = new StoryMediaStorage(directory.toString());
        var image = new MockMultipartFile("images", "large.png", "image/png", new byte[8 * 1024 * 1024 + 1]);

        assertThrows(ResponseStatusException.class, () -> storage.store(1L, image));
    }
}
