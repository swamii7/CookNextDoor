import { CustomerLink, Detail, LegalDocument } from "./document";

export default function TermsPage() {
  return (
    <LegalDocument intro="These terms apply when you use the Cook Next Door website or the Cook Next Door app for Android or iPhone.">
      <h2>Who we are</h2>
      <p>Cook Next Door is operated by <Detail field="operator" />. Our registered address is <Detail field="address" />.</p>
      <p>Our marketplace connects customers with independent home cooks (“home chefs”) nearby, currently in Mumbai and Panvel. You order from a home chef and collect the food from their kitchen. Cook Next Door does not cook, store or handle the food.</p>

      <h2>Current status</h2>
      <p>The service is in an early testing phase. Ordering is available for testing, and features may change. Orders placed during this phase are test orders. They are kept separate from real orders, and no money changes hands. We do not collect payments through the app or website, and delivery is not available.</p>

      <h2>Your account</h2>
      <p>Sign in with your phone number and a one-time passcode (OTP). You must be at least 18 or have a parent’s or guardian’s consent. Keep your account information accurate and your passcode private. You are responsible for activity on your account.</p>
      <p>You can <CustomerLink path="/delete-account">request account deletion</CustomerLink> at any time.</p>

      <h2>Home chefs’ responsibilities</h2>
      <p>Home chefs work independently. They are not Cook Next Door employees. Each chef is solely responsible for:</p>
      <ul>
        <li>Preparing food safely and maintaining kitchen hygiene.</li>
        <li>Accurately declaring ingredients, allergens and Veg or Non-Veg status.</li>
        <li>Keeping listings, prices, availability and pickup hours accurate.</li>
        <li>Holding any registration or licence required by Indian food safety law, including applicable Food Safety and Standards Authority of India (FSSAI) requirements.</li>
      </ul>
      <p>Unless a listing explicitly states otherwise, Cook Next Door does not verify or guarantee food quality or licensing.</p>

      <h2>Orders and pickup</h2>
      <p>Chefs set their prices in Indian rupees (INR). Placing an order sends a request to the chef, who may accept or decline it. Wait for acceptance before travelling to the kitchen. Collect your food within the pickup window you chose.</p>
      <p>For cancellation help, check your order or contact <CustomerLink path="/support">Support</CustomerLink>. When online payments launch, we will show the applicable refund terms at checkout and update these terms.</p>

      <h2>Allergens and dietary information</h2>
      <p>We show what the chef or Community Shelf poster declares. We cannot guarantee that food is free of allergens. If you have an allergy, confirm the ingredients and preparation methods with the chef or poster before eating.</p>

      <h2>Community Shelf</h2>
      <p>Neighbours may share surplus food for free. If you post food, describe it honestly, state the pickup window and disclose allergens. Never share unsafe, expired or spoiled food. Recipients accept shared food at their own risk.</p>

      <h2>Acceptable use, ratings and reviews</h2>
      <p>Do not post unlawful, false or abusive content, misuse the service, scrape data or interfere with its operation. Ratings and reviews must be honest and based on real orders you placed. We have zero tolerance for objectionable or abusive content or users. You can report a Community post or block its sharer in the app; we review reports within 24 hours and remove content or suspend accounts that break these rules.</p>

      <h2>Notifications</h2>
      <p>We send order updates and account notifications. You can turn off push notifications in your device settings.</p>

      <h2>Intellectual property and third-party services</h2>
      <p>Respect the rights of the people who own the software, brand, photos and text on Cook Next Door. Only post content you have the right to share. Using the service does not transfer ownership of anyone else’s work to you.</p>
      <p>Clerk provides sign-in. Map data is © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Third-party services may have their own terms.</p>

      <h2>Disclaimers and liability</h2>
      <p>We provide the service “as is”. We cannot promise uninterrupted access or that a chef will fulfil every request. To the extent permitted by Indian law, Cook Next Door is not liable for indirect or consequential losses arising from use of the service. Nothing in these terms limits rights or remedies that Indian law does not allow us to exclude.</p>

      <h2>Changes and governing law</h2>
      <p>We may update these terms as the service changes. We will post revisions here and change the date above.</p>
      <p>Indian law governs these terms. Subject to any rights you have under applicable law, the courts in <Detail field="city" /> have jurisdiction over disputes.</p>
    </LegalDocument>
  );
}
