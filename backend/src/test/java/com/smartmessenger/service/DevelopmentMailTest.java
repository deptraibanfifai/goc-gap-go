package com.smartmessenger.service;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;
class DevelopmentMailTest {
    @Test void consoleMailIsOffByDefault() {
        assertFalse(DevelopmentMail.enabled(false, null));
    }
    @Test void consoleMailRequiresExplicitDevProfile() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("production");
        assertThrows(IllegalStateException.class, () -> DevelopmentMail.enabled(true, environment));
        environment.setActiveProfiles("dev");
        assertTrue(DevelopmentMail.enabled(true, environment));
        environment.setActiveProfiles("dev", "production");
        assertThrows(IllegalStateException.class, () -> DevelopmentMail.enabled(true, environment));
    }
}
