package com.hostelsync.backend.service;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;

/**
 * Dispatches official hostel admission and login credential emails to admitted students,
 * falling back cleanly with a detailed log when SMTP credentials are not configured.
 */
@Service
public class CredentialEmailService {

    private static final Logger log = LoggerFactory.getLogger(CredentialEmailService.class);

    private final JavaMailSender mailSender;
    private final String mailUsername;
    private final String mailPassword;
    private final String mailFrom;
    private final String frontendUrl;

    public CredentialEmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${spring.mail.password:}") String mailPassword,
            @Value("${app.mail.from:no-reply@gpsakoli.ac.in}") String mailFrom,
            @Value("${app.frontend.url:http://localhost:5174}") String frontendUrl) {
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailUsername = mailUsername;
        this.mailPassword = mailPassword;
        this.mailFrom = mailFrom;
        this.frontendUrl = frontendUrl;
    }

    public EmailDispatchResult sendAdmissionCredentials(
            String toEmail,
            String studentName,
            String applicationNumber,
            String enrollmentNumber,
            String hostelName,
            Integer floorNumber,
            String roomNumber,
            String username,
            String plainPassword) {

        String floorLabel = formatFloorLabel(floorNumber);
        String loginUrl = frontendUrl.endsWith("/") ? frontendUrl + "login" : frontendUrl + "/login";

        if (mailSender == null || !StringUtils.hasText(mailUsername) || !StringUtils.hasText(mailPassword)) {
            log.info("""
                    ================ [HOSTELSYNC EMAIL DISPATCH LOG - SMTP NOT CONFIGURED] ================
                    To: {}
                    Subject: HostelSync Admission Confirmed & Login Credentials ({})
                    Student: {} ({})
                    Hostel Allotted: {} | {} | Room {}
                    Username: {}
                    Password: {}
                    Login Portal: {}
                    =======================================================================================""",
                    toEmail, applicationNumber, studentName, enrollmentNumber,
                    hostelName, floorLabel, roomNumber, username, plainPassword, loginUrl);

            return new EmailDispatchResult(
                    false,
                    "Credentials generated & logged. To send directly to " + toEmail + ", configure MAIL_USERNAME & MAIL_PASSWORD in backend SMTP settings."
            );
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());

            String fromAddress = StringUtils.hasText(mailFrom) && !mailFrom.equals("no-reply@gpsakoli.ac.in")
                    ? mailFrom
                    : mailUsername;

            helper.setFrom(fromAddress, "HostelSync — Government Polytechnic Sakoli");
            helper.setTo(toEmail);
            helper.setSubject("Hostel Admission Confirmed & Student Login Credentials (" + applicationNumber + ")");

            String htmlBody = """
                    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden;">
                      <div style="background: #0a2540; color: #ffffff; padding: 18px 24px;">
                        <div style="font-size: 11px; letter-spacing: 1.5px; color: #93c5fd; font-weight: bold;">GOVERNMENT POLYTECHNIC SAKOLI &bull; DTE CODE 04008</div>
                        <h2 style="margin: 6px 0 0; font-size: 20px;">Hostel Admission Confirmed &amp; Portal Account Active</h2>
                      </div>
                      <div style="padding: 22px 24px; color: #1e293b; line-height: 1.6;">
                        <p>Dear <strong>%s</strong>,</p>
                        <p>Your Track ID Reporting Slip (<strong>%s</strong>) has been verified by Hostel Administration and your hostel admission is officially <strong>CONFIRMED</strong>.</p>
                        <div style="background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
                          <div style="font-size: 12px; font-weight: bold; color: #166534; text-transform: uppercase;">Allotted Hostel &amp; Room</div>
                          <p style="margin: 6px 0 0; font-size: 15px;">
                            <strong>Hostel:</strong> %s<br/>
                            <strong>Floor:</strong> %s<br/>
                            <strong>Room Number:</strong> Room %s
                          </p>
                        </div>
                        <div style="background: #eff6ff; border: 1px solid #93c5fd; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
                          <div style="font-size: 12px; font-weight: bold; color: #1e40af; text-transform: uppercase;">Your Student Portal Login Credentials</div>
                          <p style="margin: 6px 0 0; font-size: 15px; font-family: monospace;">
                            <strong>Username:</strong> %s<br/>
                            <strong>Registered Email:</strong> %s<br/>
                            <strong>Password:</strong> %s
                          </p>
                          <p style="margin: 8px 0 0; font-size: 12px; color: #475569;">You can sign in using either your Username or Email address.</p>
                        </div>
                        <p style="margin-top: 18px;">
                          <a href="%s" style="display: inline-block; background: #0a2540; color: #ffffff; text-decoration: none; padding: 11px 20px; border-radius: 6px; font-weight: bold;">Login to Student Portal &rarr;</a>
                        </p>
                        <p style="font-size: 12px; color: #64748b; margin-top: 20px;">
                          Enrollment No: %s &bull; Keep your credentials confidential. Contact the Rector Office for any room key or portal assistance.
                        </p>
                      </div>
                    </div>
                    """.formatted(
                    escapeHtml(studentName),
                    escapeHtml(applicationNumber),
                    escapeHtml(hostelName),
                    escapeHtml(floorLabel),
                    escapeHtml(roomNumber),
                    escapeHtml(username),
                    escapeHtml(toEmail),
                    escapeHtml(plainPassword),
                    escapeHtml(loginUrl),
                    escapeHtml(enrollmentNumber)
            );

            helper.setText(htmlBody, true);
            mailSender.send(message);

            log.info("Admission credential email delivered to {} for application {}", toEmail, applicationNumber);
            return new EmailDispatchResult(true, "Login username & password successfully emailed to " + toEmail);
        } catch (Exception ex) {
            log.warn("Failed to deliver admission email to {} (admission still completed): {}", toEmail, ex.getMessage());
            return new EmailDispatchResult(
                    false,
                    "Admission saved, but SMTP email delivery failed (" + ex.getMessage() + "). Share the generated credentials printed below."
            );
        }
    }

    private String formatFloorLabel(Integer floor) {
        if (floor == null) return "Assigned Floor";
        if (floor == 0) return "Ground Floor";
        if (floor == 1) return "1st Floor";
        if (floor == 2) return "2nd Floor";
        if (floor == 3) return "3rd Floor";
        return floor + "th Floor";
    }

    private String escapeHtml(String value) {
        if (value == null) return "";
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    public record EmailDispatchResult(boolean sent, String message) {}
}
