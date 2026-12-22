import { CustomerLink, Detail, LegalDocument } from "./document";

export default function PrivacyPage() {
  return (
    <LegalDocument privacy intro="This policy explains how Cook Next Door uses your personal data when you visit our website or use the Cook Next Door app on Android or iPhone.">
      <h2>Who handles your data</h2>
      <p>Cook Next Door is operated by <Detail field="operator" />, with its registered address at <Detail field="address" />.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your phone number for one-time passcode (OTP) sign-in and any name or email address you add.</li>
        <li><strong>Addresses and location:</strong> pickup or delivery addresses you save, an area or PIN code you enter, and your device location if you allow access.</li>
        <li><strong>Activity:</strong> your cart, order history, favourites, ratings, reviews and Community Shelf posts.</li>
        <li><strong>Support:</strong> messages and information you send when asking for help.</li>
        <li><strong>Device and log data:</strong> a device token for push notifications, your IP address, device or browser type and basic logs for security and troubleshooting.</li>
      </ul>

      <h2>How we use and share your information</h2>
      <p>We use your information to sign you in, show nearby kitchens, process orders, send notifications and respond to support requests. We also use it to troubleshoot problems, improve the service, protect users and prevent fraud.</p>
      <p>When you order, we share your name, phone number, order details and pickup time with the chef you order from so they can prepare your food and coordinate pickup.</p>
      <p>We do not sell personal data or track you for advertising.</p>

      <h2>Location and notification choices</h2>
      <p>You can switch off location access at any time in your device or browser settings. You can still find kitchens by entering an area or PIN code manually. You can turn off push notifications in your device settings.</p>

      <h2>Service providers</h2>
      <p>We use the following services to operate Cook Next Door:</p>
      <ul>
        <li><strong>Clerk</strong> for sign-in and SMS passcodes.</li>
        <li><strong>Resend</strong> for sending emails, if you add an email address.</li>
        <li><strong>Expo and Google Firebase Cloud Messaging</strong> for push notifications.</li>
        <li><strong>OpenStreetMap-based services</strong> for maps and address searches. Searches may send the area, search text or coordinates needed for the lookup. Map data is © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.</li>
        <li><strong>Replit</strong> for hosting and database services.</li>
      </ul>
      <p>We do not process online payments at present. We will list the payment provider here when online payments launch.</p>

      <h2>How long we keep your data</h2>
      <p>We keep personal data while your account is active and as needed to meet legal obligations. After account deletion, we delete or anonymise your data, except for information we must retain by law.</p>

      <h2>Your rights in India</h2>
      <p>Under India’s Digital Personal Data Protection Act, 2023, you can request access to your personal data, ask us to correct or delete it, withdraw consent and seek redress for a grievance.</p>
      <p>To <CustomerLink path="/delete-account">request account deletion</CustomerLink>, use our account deletion page. You can also email <Detail field="contact" /> to request deletion or exercise your other rights.</p>

      <h2>Children</h2>
      <p>Cook Next Door is not directed at anyone under 18 without a parent’s or guardian’s consent.</p>

      <h2>Security</h2>
      <p>We use reasonable safeguards to protect personal data. No method of storing or transmitting information is completely secure.</p>

      <h2>Changes to this policy</h2>
      <p>We may update this policy as the service changes. We will post the revised policy here and update the date above.</p>
    </LegalDocument>
  );
}
