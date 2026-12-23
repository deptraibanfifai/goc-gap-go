package com.smartmessenger.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class VoiceUploadValidatorTest {
    @Test
    void recognizesBrowserWebmOggAndM4aContainers() throws Exception {
        byte[] webm = new byte[32];
        webm[0] = 0x1a; webm[1] = 0x45; webm[2] = (byte) 0xdf; webm[3] = (byte) 0xa3;
        assertEquals(".webm", VoiceUploadValidator.extension(new MockMultipartFile("file", "voice.webm", "audio/webm;codecs=opus", webm)));
        byte[] ogg = "OggS000000000000000000000000000000".getBytes();
        assertEquals(".ogg", VoiceUploadValidator.extension(new MockMultipartFile("file", "voice.ogg", "audio/ogg", ogg)));
        byte[] mp4 = "0000ftypM4A 00000000000000000000000".getBytes();
        assertEquals(".m4a", VoiceUploadValidator.extension(new MockMultipartFile("file", "voice.m4a", "audio/mp4", mp4)));
    }

    @Test
    void rejectsSpoofedAudioEmptyAndOversizedFiles() {
        assertThrows(ResponseStatusException.class, () -> VoiceUploadValidator.extension(
                new MockMultipartFile("file", "fake.webm", "audio/webm", "<script>not an audio file</script>".getBytes())));
        assertThrows(ResponseStatusException.class, () -> VoiceUploadValidator.extension(
                new MockMultipartFile("file", "voice.webm", "audio/webm", new byte[0])));
        assertThrows(ResponseStatusException.class, () -> VoiceUploadValidator.extension(
                new MockMultipartFile("file", "voice.webm", "audio/webm", new byte[8 * 1024 * 1024 + 1])));
    }
}
