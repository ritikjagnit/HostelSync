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
 * Dispatches official hostel shortlisting & admission credential emails to students,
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

    public EmailDispatchResult sendSelectionNotification(
            String toEmail,
            String studentName,
            String applicationNumber,
            String enrollmentNumber,
            String hostelName,
            Integer floorNumber,
            String roomNumber,
            String quotaLabel,
            Integer meritRank) {

        String subject = "Hostel Merit Shortlisted — Download Track ID Reporting Slip (" + applicationNumber + ")";
        String floorLabel = formatFloorLabel(floorNumber);
        String roomSection = StringUtils.hasText(roomNumber)
                ? "<p style=\"margin: 6px 0 0;\"><strong>Hostel:</strong> %s<br/><strong>Floor:</strong> %s<br/><strong>Provisional Room:</strong> Room %s</p>"
                    .formatted(escapeHtml(hostelName), escapeHtml(floorLabel), escapeHtml(roomNumber))
                : "<p style=\"margin: 6px 0 0;\"><strong>Hostel Block:</strong> %s<br/><em>Room &amp; Floor will be confirmed at the Hostel Office desk upon slip verification.</em></p>"
                    .formatted(escapeHtml(hostelName));

        String baseUrl = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;

        String htmlBody = """
                <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden;">
                  <div style="background: #0a2540; color: #ffffff; padding: 18px 24px;">
                    <div style="font-size: 11px; letter-spacing: 1.5px; color: #93c5fd; font-weight: bold;">GOVERNMENT POLYTECHNIC SAKOLI &bull; DTE CODE 04008</div>
                    <h2 style="margin: 6px 0 0; font-size: 20px;">Shortlisted for Hostel Admission (Track ID Slip Ready)</h2>
                  </div>
                  <div style="padding: 22px 24px; color: #1e293b; line-height: 1.6;">
                    <p>Dear <strong>%s</strong>,</p>
                    <p>Congratulations! Your hostel application (Track ID: <strong>%s</strong>) has been <strong>SHORTLISTED</strong>%s.</p>
                    <div style="background: #eff6ff; border: 1px solid #93c5fd; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
                      <div style="font-size: 12px; font-weight: bold; color: #1e40af; text-transform: uppercase;">Provisional Merit &amp; Room Details</div>
                      %s
                      <p style="margin: 6px 0 0; font-size: 13px; color: #334155;"><strong>Quota:</strong> %s</p>
                    </div>
                    <p><strong>Next Mandatory Step:</strong> Open <a href="%s">%s</a> &rarr; click <strong>Track Application Status</strong> with Track ID <strong>%s</strong> &rarr; print your <strong>Track ID Reporting Slip</strong> and visit the Hostel Office with original documents to receive your Student Portal login credentials.</p>
                    <p style="font-size: 12px; color: #64748b; margin-top: 18px;">Enrollment No: %s</p>
                  </div>
                </div>
                """.formatted(
                escapeHtml(studentName),
                escapeHtml(applicationNumber),
                meritRank != null ? " at <strong>Rank #" + meritRank + "</strong>" : "",
                roomSection,
                escapeHtml(StringUtils.hasText(quotaLabel) ? quotaLabel : "MERIT"),
                escapeHtml(baseUrl),
                escapeHtml(baseUrl),
                escapeHtml(applicationNumber),
                escapeHtml(enrollmentNumber)
        );

        String fallbackLog = String.format(
                "To: %s | Subject: %s | Student: %s (%s) | Room: %s %s %s",
                toEmail, subject, studentName, enrollmentNumber, hostelName, floorLabel, roomNumber);
        return sendHtmlMail(toEmail, subject, htmlBody, "Shortlist notification email delivered to " + toEmail, fallbackLog);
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
        String subject = "Hostel Admission Confirmed & Student Login Credentials (" + applicationNumber + ")";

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

        String fallbackLog = String.format(
                """
                ================ [HOSTELSYNC EMAIL DISPATCH LOG - SMTP NOT CONFIGURED] ================
                To: %s
                Subject: %s
                Student: %s (%s)
                Hostel Allotted: %s | %s | Room %s
                Username: %s
                Password: %s
                Login Portal: %s
                =======================================================================================""",
                toEmail, subject, studentName, enrollmentNumber,
                hostelName, floorLabel, roomNumber, username, plainPassword, loginUrl);

        return sendHtmlMail(toEmail, subject, htmlBody, "Login username & password successfully emailed to " + toEmail, fallbackLog);
    }

    public EmailDispatchResult sendPasswordResetOtp(
            String toEmail,
            String fullName,
            String username,
            String otp) {

        String subject = "HostelSync Password Reset OTP — Government Polytechnic Sakoli";
        String htmlBody = """
                <div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden;">
                  <div style="background: #0a2540; color: #ffffff; padding: 18px 24px;">
                    <div style="font-size: 11px; letter-spacing: 1.5px; color: #93c5fd; font-weight: bold;">GOVERNMENT POLYTECHNIC SAKOLI &bull; HOSTELSYNC</div>
                    <h2 style="margin: 6px 0 0; font-size: 20px;">Password Reset Verification Code</h2>
                  </div>
                  <div style="padding: 22px 24px; color: #1e293b; line-height: 1.6;">
                    <p>Dear <strong>%s</strong>,</p>
                    <p>We received a request to reset the HostelSync portal password for your account%s.</p>
                    <div style="background: #eff6ff; border: 1px dashed #2563eb; border-radius: 8px; padding: 16px; margin: 18px 0; text-align: center;">
                      <div style="font-size: 11px; font-weight: bold; color: #1e40af; letter-spacing: 1px; text-transform: uppercase;">One-Time Verification Code (Valid 15 Mins)</div>
                      <div style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0f172a; font-family: monospace; margin-top: 6px;">%s</div>
                    </div>
                    <p style="font-size: 13px; color: #475569;">Enter this 6-digit OTP on the Login &rarr; Forgot Password screen to set a new password. If you did not request this reset, please ignore this email.</p>
                  </div>
                </div>
                """.formatted(
                escapeHtml(fullName),
                StringUtils.hasText(username) ? " (<strong>" + escapeHtml(username) + "</strong>)" : "",
                escapeHtml(otp)
        );

        String fallbackLog = String.format(
                "================ [HOSTELSYNC PASSWORD RESET OTP - SMTP NOT CONFIGURED] ================\n" +
                "To: %s | User: %s | OTP: %s (valid 15 mins)\n" +
                "======================================================================================",
                toEmail, username, otp);

        return sendHtmlMail(toEmail, subject, htmlBody, "6-digit password reset OTP emailed to " + toEmail, fallbackLog);
    }

    private EmailDispatchResult sendHtmlMail(
            String toEmail,
            String subject,
            String htmlBody,
            String successMessage,
            String fallbackLog) {

        if (mailSender == null || !StringUtils.hasText(mailUsername) || !StringUtils.hasText(mailPassword)) {
            log.info("\n{}", fallbackLog);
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
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);

            log.info("Email [{}] delivered to {}", subject, toEmail);
            return new EmailDispatchResult(true, successMessage);
        } catch (Exception ex) {
            log.warn("Failed to deliver email [{}] to {}: {}", subject, toEmail, ex.getMessage());
            return new EmailDispatchResult(
                    false,
                    "Action saved, but SMTP email delivery failed (" + ex.getMessage() + ")."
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
