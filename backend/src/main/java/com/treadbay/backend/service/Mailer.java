package com.treadbay.backend.service;

import java.util.Properties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;

/** The only class that sends email. It throws MailException when the mail server refuses or can't be reached. */
@Component
public class Mailer {

    private final JavaMailSenderImpl server = new JavaMailSenderImpl();
    private final String from;

    // set these as environment variables; never put them in the code
    public Mailer(@Value("${SMTP_HOST:}") String host, @Value("${SMTP_PORT:}") String port,
            @Value("${SMTP_USERNAME:}") String username, @Value("${SMTP_PASSWORD:}") String password,
            @Value("${MAIL_FROM:}") String from) {
        this.from = from.isBlank() ? username.trim() : from.trim();
        server.setHost(host.trim());
        server.setPort(port.isBlank() ? 587 : Integer.parseInt(port.trim()));
        server.setUsername(username.trim());
        server.setPassword(password.trim());
        server.setDefaultEncoding("UTF-8");
        Properties settings = server.getJavaMailProperties();
        settings.put("mail.smtp.auth", "true");
        // the password never travels unencrypted: port 465 starts out encrypted, the others switch to it
        settings.put(server.getPort() == 465 ? "mail.smtp.ssl.enable" : "mail.smtp.starttls.enable", "true");
        settings.put("mail.smtp.starttls.required", String.valueOf(server.getPort() != 465));
        for (String wait : new String[] {"connectiontimeout", "timeout", "writetimeout"}) {
            settings.put("mail.smtp." + wait, "15000");
        }
    }

    public boolean configured() {
        return !server.getHost().isBlank() && !from.isBlank();
    }

    public void send(String to, String subject, String text) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        server.send(message);
    }
}
