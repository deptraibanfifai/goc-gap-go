package com.smartmessenger.service;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

public final class DevelopmentMail {
    private DevelopmentMail() {}
    public static boolean enabled(boolean requested, Environment environment) {
        if (!requested) return false;
        if (environment == null || !environment.acceptsProfiles(Profiles.of("dev"))
                || environment.acceptsProfiles(Profiles.of("prod", "production")))
            throw new IllegalStateException("MAIL_DEV_CONSOLE chỉ được dùng với profile dev. Không bật trên hệ thống thật.");
        return true;
    }
    public static void write(String purpose, String email, String code) {
        org.slf4j.LoggerFactory.getLogger(DevelopmentMail.class)
                .warn("[LOCAL DEV MAIL] {} | {} | code={} (không gửi email thật)", purpose, email, code);
    }
}
