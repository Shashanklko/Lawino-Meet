package com.lawinomeet.chat.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ChatSchemaUpdater implements ApplicationRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        try {
            jdbcTemplate.execute("ALTER TABLE chat_messages MODIFY COLUMN attachment_url TEXT NULL");
            log.info("Verified chat_messages.attachment_url is TEXT");
        } catch (Exception ex) {
            log.debug("Skipping attachment_url ALTER TABLE (non-MySQL or already applied): {}", ex.getMessage());
        }
    }
}
