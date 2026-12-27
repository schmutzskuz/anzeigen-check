# Privacy policy – TagCheck

Last updated: 27 December 2026

TagCheck is a browser extension and an Android app that check an ad on kleinanzeigen.de for typical
signs of fraud. This policy describes which data is processed. TagCheck is a private project and
is not affiliated with Kleinanzeigen.

## Controller

<!-- anbieter: von build.mjs aus docs/anbieter.json geschrieben, dort ändern -->
Florian Felsmann\
Westweg 2B\
85375 Neufahrn\
Email: info@tagcheck.info
<!-- /anbieter -->

The controller is the operator of the server `api.tagcheck.info`, which the extension and the app use
to compare checksums.

## Summary

- **Android 2.0.1 (Google Play)**, **Chrome and Edge 2.0.2 (Chrome Web Store)** and **Firefox 2.0.2 (Mozilla Add-ons)** let you contribute data for future comparisons. This is off by default. You can check listings and compare prices without contributing.
- In Chrome and Edge, you first decide whether to allow listing checks. Firefox asks for its own data permissions. You can check chats and links locally in Chrome and Edge even if you decline listing checks.
- **Older Android APK 2.0.0 (direct download from GitHub).** Contributions are on by default. You can turn off “Share anonymous hashes” and still receive comparisons. Despite the old setting’s name, the data can sometimes be linked to individuals.
- Earlier browser versions 2.0.0 and 2.0.1 used the same default. With site access, they checked listings automatically. Chrome and Edge did not ask for separate consent to listing checks in those versions.
- The extension reads the ad you have opened yourself. For the **price check** it reads one page
  of Kleinanzeigen search results if needed when you open an ad. It reads the page with the **seller's
  other ads** only on a **warning sign** or when you click. You can switch the automatic requests
  off (see below).
- TagCheck receives listing IDs, hashes and basic listing details for comparisons. Only
  explicit assessment feedback includes a snapshot with the title and description.
  These texts may contain personal data. With “Feedback & ideas”, the developer receives
  your category and message instead.
- Registration for the Google Play test has closed. See “Tester sign-up” for details
  about the former registration process.
- No TagCheck account is required. The extension includes no ads or tracking services.
  See the section on sharing with third parties for comparison results, reverse image
  searches you start yourself and tester registration.
- Stored listing data is due for cleanup after **365 days** without a new check
  with sharing enabled. See “Request data deletion”.
- The **Android app** uses the same hashes and basic details for regular comparisons. See “Android app” for differences.

## How the extension uses data

The extension uses data to flag scams on Kleinanzeigen. This includes checking listings,
comparing offers and, from browser version 2.0.1, checking chats locally on request.
Voluntary reports support manual review and improvement of those features. Technical
data helps prevent abuse. Other users receive only the comparison results described
below. The data is not intended for sale, advertising or credit scoring. The developer can read feedback you explicitly send.

A local check may also process names, contact details, payment information or security
codes present in the selected text or image. TagCheck looks for warning signs such as
requests for bank details. Do not enter real credentials or verification codes. Cover
unnecessary details in screenshots. The chat check attaches none of this to feedback.

## Browser version 2.0.2 – your choices

**Chrome and Edge.** If you have not made a choice, Settings opens on installation or update. Only **Agree and check listings** enables reading the open listing and making the requests to Kleinanzeigen and TagCheck described below. If you choose **Decline** or close the page without agreeing, listing checks, connection tests and feedback submissions stay off. You can still check chats and links locally.

Choose **Withdraw consent** in Settings to stop listing checks, active contributions and further transmissions for these features. TagCheck tries to cancel requests in progress and clears session results. This cannot recall data already sent. See “Request data deletion” below.

**Optional contributions in all three browsers.** Chrome and Edge offer this separate choice after you agree to listing checks. In Firefox, you can also find it in TagCheck Settings. Only “Yes, I’d like to contribute” allows new contributions. Choosing “No thanks” or closing without agreeing leaves contributions off. Your choice takes effect immediately. Choose “Stop contributing” at any time to stop new contributions. Listing checks stay on.

## Firefox data permissions

To compare listings, TagCheck needs Firefox permissions for **website content**
and **browsing activity**. The listing ID identifies the listing you check.
TagCheck does not access the Firefox history database. Firefox asks for the required permissions at installation. They allow comparisons but do not switch on contributions. Firefox does not show the additional listing consent dialog used in Chrome and Edge. To stop checks entirely, disable the extension. The optional permissions below are separate.

## Optional feedback in the browser extension from version 2.0.0

By choosing “Send”, you allow the developer to read the snapshot and assessment described
under “Feedback”. For “Feedback & ideas”, choosing “Send feedback” allows the developer
to review your category and message.

In Firefox, you can grant or revoke two optional permissions separately in TagCheck
settings or in `about:addons`. **Personal communications** covers comments and messages.
**Technical and interaction data** covers browser type and TagCheck version here. Assessment feedback requires
technical details. Adding a comment also requires permission for text. “Feedback & ideas”
only requires permission for text. Listing checks work without these optional permissions.
Revocation stops future submissions of the relevant type. Earlier reports remain subject
to the retention periods below. This version disables TagCheck in private Firefox windows.

## What happens in your browser

On the open ad page the extension reads: ad ID, page address, title, price (including an earlier,
reduced price), description, photo addresses, category, postcode and town, date of posting, the
seller's name and user number, type of seller, "active since" date, number of ads, badges and
ratings, as well as shipping and "Sicher bezahlen" (secure payment) details. The assessment takes
place in your browser.

For the photo comparison the extension loads the ad's photos from `img.kleinanzeigen.de` (without
cookies) and calculates a checksum (hash) in your browser. If an ad above 300 € has only one photo,
it also checks in your browser whether it is a product shot with a plain background. The regular comparison keeps this result
on your device. It may be included in the snapshot if you send assessment feedback.

**Earlier browser versions 2.0.0 and 2.0.1.** In these versions, the following data can persist in the extension profile across browser restarts. The next section explains what changed in browser version 2.0.2.

- your settings (language, "share anonymous hashes", automatic price check on or off, the server
  address in the developer version),
- appearance, version notices and timestamps for request intervals and temporary blocks,
- the results of the server comparison per ad ID (24 hours),
- the results of the search for similar ads per ad ID (search words as well as number, title,
  price, town, link and preview address of the matches and comparison offers, the matching photo
  hashes and a sequence number showing which matches come from the same seller, plus the
  comparison price as a median with the number of offers; 60 days),
- per search query the results of the first page (number, title, price, town, user number, link,
  image addresses, text excerpt), so that the same search is not requested again for another ad
  (24 hours),
- the time of the last search, to keep the minimum interval between two searches,
- per ad ID a note that an automatic search has already been made (60 days),
- for a seller's other ads per user number: number, price and date of each ad, whether it is
  offered as new, whether the title names a device, the checksum of its preview image, sentence
  checksums of its text excerpt and the matches reported by the server – no titles, texts or image
  addresses (24 hours), plus a note about an automatic request (24 hours),
- per ad ID the result of the sentence comparison (checksums and numbers of matches, 24 hours),
- per ad ID, whether you gave feedback and which (180 days).

Expired entries are removed during a later check or search. **Settings → Advanced → Clear cache** removes results and automatic search and seller request markers. Your feedback choice and its timestamp remain. Removing the extension removes its browser storage.

### Browser version 2.0.2 – storage and migration

- Settings, permissions, appearance, version notices, timestamps and technical request limits remain in the local profile. Strong encryption of browser storage as a whole is not guaranteed.
- Comparison results, search results and excerpts, seller and sentence comparisons and feedback choices stay in session storage at most until the browser session ends. The periods above are upper limits. Results can expire earlier if space runs low. Restarting the background worker does not end the session. Restarting the browser or choosing **Clear cache** removes results and feedback markers.
- To avoid repeated automatic requests, TagCheck encrypts the request type, ID and time using **AES-256-GCM**. The wait is 60 days per listing and 24 hours per seller. Clearing the cache preserves these limits. Expired markers are removed on the next worker start or during cleanup. The non-exportable key is stored in IndexedDB in the same browser profile. Someone controlling the entire profile or the running extension may still gain access.
- On startup after the update, TagCheck removes known old result and feedback entries and encrypts still-valid request limits before removing their old markers. Language, appearance and your automatic search preference are preserved. If preparation fails, listing checks stay off until a retry succeeds. Older profile backups and data stored independently by the browser are unaffected.

## Price check (searching for similar ads)

The extension searches Kleinanzeigen using title words and, where relevant,
variant details such as storage capacity from the description.

- **automatically** once when you open an ad (only for the visible tab, at most once per ad, even
  if the attempt fails), or
- when you click **Search similar listings** in the panel.

You can switch the automatic request off in the settings with **Run the price check automatically** (default: on); the search then only runs when you click.

To keep requests to a minimum, the extension keeps query results for up to 24 hours (in version 2.0.2, no longer than the current session) and reuses them for
ads with the same search. It also asks the server for a **market price** that other users have
determined for the same search (see below); if one is available, no request to Kleinanzeigen is
needed.

The request works like your own search: with your Kleinanzeigen cookies, i.e. including your login
there. Kleinanzeigen can therefore associate it with you; the Kleinanzeigen privacy policy applies.

The extension reads the first results page, loads the first photo of each result (without
cookies) and compares it in your browser with the photos of the open ad. There are at least 10
seconds between two searches.

## Checking the seller's other ads

When you click **Check the seller’s other listings** – or automatically once on a warning sign, which
can be switched off with the same setting – the extension calls the seller's public "all ads"
page in your browser (first page, with your Kleinanzeigen cookies). Warning signs are "friends and
family" in the text, an account younger than 30 days, contact details in the text, a sob story, a
generic seller name such as "Privat", a withheld pickup address with shipping as an alternative,
or suspicious phrases. The extension evaluates the number of ads, prices, dates, whether items are
offered as new and whether they are devices – in your browser. Automatic requests are limited to one per seller in 24 hours. The same minimum interval as for searches applies.

The extension also loads the preview image of each of these ads from `img.kleinanzeigen.de`
(without cookies), calculates a checksum in your browser and asks the server **in a single request** whether these photos appear with other sellers. Only the following is sent: platform,
number of the open ad, seller hash (see below), up to 50 photo checksums and the numbers of the
listed ads so that they do not count as matches. The image query stores no comparison records for this list.
With sharing enabled, a separate text comparison can store ad IDs and sentence hashes.

## What is sent to the server

Regular comparisons send neither photo files nor full listing texts to TagCheck. The store version uses HTTPS without cookies to contact `https://api.tagcheck.info`. As needed, it requests matches for listings, photos and sentences and looks up market prices. The table distinguishes query data from additional fields sent when contributions are enabled.

| Data | Explanation |
|---|---|
| Platform and ad ID | e.g. "kleinanzeigen" and the number of the ad |
| Seller hash | SHA-256 of platform, seller name and "active since" date |
| Title hash and description hash | checksums in place of full texts |
| Title word hashes | one checksum per word of the ad title (at most 20), without order |
| Sentence checksums | one checksum per longer sentence of the description (8 words or more, without numbers, title words, specification lines and common phrases, at most 30), plus a checksum of the seller's user number (SHA-256). With contributions enabled, also the same checksums from the text excerpts of similar ads found and of the seller's other ads (at most 8 sentences per ad) – without additional requests. The text itself is not transmitted |
| Market price | a checksum of the search query and category. With contributions enabled, after your own search, also the median found (in cents) and the number of comparison offers |
| Variant and exclusion words | only if a variant was detected in the description: checksums of the search words and of words such as "Tausch" (swap) or "Hülle" (case); not stored |
| Photo hashes | one short checksum per checked photo of the open ad (up to 10) |
| Price | in cents |
| Category | e.g. "Elektronik > Konsolen" |
| Postcode | only the first two digits |
| Share yes/no | whether contributions are enabled |

Checksums are **pseudonyms**. Anyone who knows a seller’s name and “active since” date can recalculate the corresponding hash. Known photos or sentences can also be compared with stored checksums. A word list can reveal which words a listing title contains. Their order is not transmitted.

**Test connection** checks availability and sends synthetic sample data without your listing. This also generates technical connection data.

## What the server stores

**Your choice in Android 2.0.1 and browser version 2.0.2.** Contributions are off by default. Only your explicit agreement turns them on. TagCheck saves your choice locally. A setting that was on by default before the update does not count as consent. A saved refusal is respected.

**Without contributions**, regular listing checks still work, including price comparisons and database queries, provided you have allowed listing checks. TagCheck sends the necessary query data listed in the table. The server compares it without saving new contributions. TagCheck omits sentence lists from other listings and does not submit your own market price reports. Photo queries remain available.

**With contributions**, TagCheck can store the following data for future comparisons. We do not ask for your name or email address for this purpose or store them as comparison data. Contributions exclude full photos, listing texts and chats. Listing IDs and checksums can be linked to listings or sellers.

The server stores the platform, listing ID,
seller, title and description hashes, price, category, postcode prefix, first and last
shared comparison times, ordered photo hashes and title word hashes. Sentence hashes
are stored separately with the platform, listing ID, seller checksum and last submission
time, including for comparison listings. Market reports retain the last median, offer
count and submission time per platform, query hash and IP hash. These fields can link records.

**Withdrawal.** You can stop contributing at any time in Settings. This prevents future voluntary contributions. It does not automatically delete data already sent. The periods under “Retention” still apply. Data already passed to Android’s networking interface or to the server cannot be recalled.

Regardless of this setting, the server processes technical data for rate limiting and may keep
server logs. This setting does not control voluntary feedback.

Anyone checking an ad receives from the server the numbers of other ads with similar photos or
texts, for similar photos also their stored price, which of their own photos they match, whether
they come from the same seller as the checked ad or from each other (without the seller hash),
whether the checked ad has been known for longer, and a comparison price. If a variant was
detected, it also returns the number and price of up to 50 ads in the same category whose title
contains all words of the variant. For sentence checksums, you receive how many other sellers use
the same sentence and up to three ad numbers. The server only returns a market price once at least
two reports with different IP hashes have similar values, and then provides their average, the average number of comparable offers,
the number of matching reports and information about their age.

### IP address

For rate limiting, market prices and assessment feedback the application stores
a hash of the IP address and a secret value instead of the plain IP address.
Assessment reports are limited to one per listing and IP hash and 30 per day.
For request limits the database records a time window and request count.
Time windows over one hour old are eligible for daily cleanup.
The rate limit, market reports and assessment feedback use the same IP hash.
These entries can therefore be linked. Several people may use the same IP address.

Independently of this, the web server running the software may keep the usual access and error
logs containing the IP address, time, requested address and browser identification. They serve
secure operation.

### Hosting and access controls

STRATO hosts the TagCheck website and API. The app and extension send data to the API
over HTTPS. Accessing reports, ideas and tester addresses through the administration
interface requires a separate access key. The application stores pseudonymous hashes
in place of the connecting IP in the database fields described above.

At the last check, database encryption was disabled. Encrypting transfers and backups does not encrypt the live database. The controlled switch to an encrypted database and the full production security review, including restart verification, are still pending.

Android versions 2.0.0 and 2.0.1 and earlier browser versions 2.0.0 and 2.0.1 add no encryption of their own to local storage. In browser version 2.0.2, the protection described above applies to automatic request limits.

Since 26 December 2026, automatic transfer of an encrypted database export from STRATO to a server hosted by netcup has been configured for recovery. The export can include feedback and older records. Healthchecks.io receives status signals and technical server connection data for failure alerts. These signals are designed to exclude database contents and user messages. Other copies have different safeguards. Some SQL exports are unencrypted.

Web server and PHP error logs may contain connection data and technical error messages
with request details. They support troubleshooting and secure operation. Exact retention
periods for logs and backup copies and consistent encryption across these stores have
not been confirmed. Deleting a record in the active database does not automatically
delete those copies. A full restore of a real backup in isolation and verification of actual retention periods are still pending.

## Feedback & ideas

Only when you choose “Send feedback” are the category and message (up to 1,000 characters)
sent to the TagCheck server to review suggestions and problem reports. No account or email
address is required. No listing, score, seller details, photos or chat messages are attached.
Please leave these and personal information out of your message.

The server stores the message, category, a separate number and time of receipt. The administration interface
excludes messages that are 180 days old or older. Daily cleanup is configured to delete
messages once they reach 179 days. To prevent spam,
the server accepts up to five messages per IP address per UTC day. A hash derived from the IP,
day, slot and a secret value is removed during the next daily cleanup after the day ends.
The usual request limit described under “IP address” also applies.

## Link checks, chat checks, sharing and history

The link checker examines addresses locally without opening them. If you share
a clearly identifiable listing with TagCheck, the app requests the listing from
Kleinanzeigen without including the surrounding text or tracking parameters.

**Browser chat check from 2.0.1 (beta).** Only when you select “Check current conversation” does TagCheck read the loaded messages and sender roles from your open Kleinanzeigen conversation once. Your messages provide context. TagCheck can also recognise gaps, certain safety notices, payment events and protected images. It does not load more messages or open attachments. For recognised protected images with accompanying text, you can choose a text-only check. The image remains unchecked. You can also paste text or select up to twelve screenshots yourself. Review recognised text and sender roles. Text recognition and analysis run locally.

Unknown layouts stop the import. The extension does not monitor chats, upload the content
being checked or retain chat history. Chat text and images are kept out of both local extension storage and session storage. Text recognition uses bundled files. Only the new
details tab can retrieve the snapshot from memory, once within **15 seconds**. This
limit applies to the handoff, not to viewing time. Reloading cannot retrieve it again.
Close the view after checking. You control your original files and clipboard.

The Android app processes chat messages and screenshots locally on your device.
For text recognition (beta), you select images or share them with TagCheck.
The chat checker (beta) does not send this content to a server or keep a chat
history. Leaving the chat checker clears the preview. Your original images
stay where you saved them.

You choose where to share or copy the summary. It contains no chat text,
images or listing IDs.

If you enable history in the Android app, up to 50 checks with listing ID, short title, time,
score, risk level and brief reasons stay on your device for up to 30 days.
If the app is closed, it removes expired entries the next time it starts.
History is not sent to the server.

## Feedback (“Looks right” / “Wrong assessment”)

Below the score you can select **“Looks right”** or **“Wrong assessment”**. In the
browser you confirm either choice with “Send”. **In the Android app, “Looks right” sends immediately.** For “Wrong assessment”, choose “too strict”, “too lenient” or
“other” and optionally add a comment (up to 300 characters). All submissions send
the following data for manual review.

- ad number, the score shown, the reasons (IDs and points), your choice and your comment,
- platform (Chrome including Edge, Firefox or Android) and TagCheck version,
- a **snapshot of the ad**, so that the assessment can be traced even after the ad has been
  deleted: title (up to 200 characters), price (including an earlier one) and price type, posting date, category and its ID,
  item condition, description (up to 6,000 characters), photo count and hashes of checked photos, whether the only photo is a product image,
  badges, shipping or pickup, “Sicher bezahlen”, the account's “active since” date, private or
  commercial, imprint, number of ads and ratings, whether the seller name is generic (e.g. “Privat”),
  and the price comparison (median, offer count, category, search terms, market price source
  and, where available, median and count for offers with similar photos),
- the **numbers of the ads** that TagCheck found as the counterpart of an identical photo, text or
  sentence (up to 10 per list), with photo hash distance, a measure of image structure
  and match type. The IDs can link back to public listings.

Photos are not sent. Seller name, user number, postcode and town are not separate fields
in assessment feedback. The title, description or search terms may include such information.
Please do not write personal details in the comment.

The server stores one feedback entry per ad and IP hash. New feedback with the same combination
replaces the previous entry. Texts are stored without HTML. Feedback is only used to
find wrong assessments and to improve the rules by hand. It never changes an assessment
automatically and is not shared with other users. The controller may check the listing and
save a status and an internal note with the report. This does not extend the retention period. Daily cleanup deletes entries more than
**180 days** after their last submission.

Each feedback submission requires your own action, independently of comparison contributions.

## Website tagcheck.info

The website https://tagcheck.info sets no cookies, contains no tracking or analytics and loads
nothing from other servers (no external fonts, scripts or images). The web server processes your connection and may keep the access
and error logs described above. Links to the stores, to GitHub (download of the Android
app) or to Ko-fi only open the provider's page when clicked; their privacy policies then apply.

## Tester sign-up for the Play Store test

Website registration is closed. If you voluntarily signed up using the former form, the
following information still applies to the data sent to api.tagcheck.info with your **consent**.

- **What is stored:** the email address of your Google account, the time of the sign-up and the
  language of the page (German or English). The tester list stores no IP address. For protection against abuse
  only the IP hash of the request limit applies (see “IP address”).
- **Purpose:** the address is used solely to add you to the tester list in the Google Play Console so
  that you can take part in the test, and to send you a one-time email with the link to join as soon as
  the test is unlocked for you. You will not get any other emails (e.g. advertising or newsletters).
- **Disclosure:** by adding you to the tester list, Google (Google Play) processes your address under
  its own privacy policy. I do not pass it on otherwise.
- **Deletion:** Addresses are scheduled for deletion after the test. The daily task
  covers tester addresses after 90 days. Removal from the Play Console tester list
  is a separate step.
- **Withdrawal:** you can withdraw your consent at any time with an email to info@tagcheck.info; I
  then delete your address (also from the tester list). Processing that has already taken place is not
  affected.
- **Protection against abuse:** the form has a hidden field that only programs fill in, and a limit
  on new entries per hour. Addresses entered twice are ignored.

## Android app

The Android app “TagCheck” checks an ad that you send to it from the Kleinanzeigen app via
**Share → TagCheck**, or whose link or number you paste. It uses the same rules and sends **the same checksums and limited details as the extension** for regular comparisons. A snapshot is sent
only when you explicitly report an assessment. With “Feedback & ideas”, you send your own message
and category instead. There is no account, advertising, tracking, analytics or crash reporting service.

**Android 2.0.1 from Google Play.** You can choose whether to contribute after setup. If you update the app, the question appears after any update notice. “Yes, I’d like to contribute” allows contributions. “No thanks” and the Back button count as declining. In Settings, use “Contribute data to future comparisons” to opt in explicitly later or switch contributions off at any time. Price comparisons and database queries work either way.

**Older Android APK 2.0.0 from GitHub.** This version still has “Share anonymous hashes” on by default. It does not show the new prompt.

**Both Android versions** check chat text, links and selected screenshots locally. See “Link checks, chat checks, sharing and history” for details on text recognition (OCR), optional local listing history and sharing results.

Differences from the extension:

- The app loads the page of the shared ad itself from `www.kleinanzeigen.de`, directly from your
  phone and therefore with your IP address, and reads it on the phone. It fetches search results
  and the seller's “all ads” page in the same way as the extension, with the intervals and caches of browser version 2.0.0.
- These requests are made **without cookies** and without your Kleinanzeigen login. Kleinanzeigen
  sees your IP address and a browser identifier. So that Kleinanzeigen delivers the complete page,
  the app identifies itself as a desktop browser.
- The server is fixed (`api.tagcheck.info`). The app identifies itself there with the ID
  `android-app://info.tagcheck.app`.
- The app stores the comparison data and markers described for browser version 2.0.0 locally on the phone (see
  “What happens in your browser”). It also records that you have seen the introduction and stores local history if enabled. The page
  of the checked ad itself is not stored. The app is
  excluded from Android backups. **Settings → Clear cache** deletes the results immediately;
  uninstalling the app deletes all its data.
- The app only needs the **Internet** permission.
- Google Play handles updates for Play installations. Other installations check
  `https://tagcheck.info/app-version.json` on start or return, caching a successful check for an hour to tell you about a newer version. The app sends no listing data during this check. The usual web server access
  logs arise. The “Download” link only opens GitHub when you tap it.
- Links (open ad, comparison offers, reverse image search, privacy policy, Ko-fi) only open in the
  browser or the Kleinanzeigen app when you tap them; their privacy policies then apply.

## Legal basis

For local checks you request, listing checks and comparisons, processing voluntary reports and operating the service
securely, including troubleshooting and recovery, the controller relies on Art. 6(1)(f) GDPR.
The legitimate interests are fraud prevention, improving warnings and keeping the service
available. Listing and seller details come from Kleinanzeigen, including public offers by
other sellers, and submitted snapshots. The score is automated guidance. TagCheck does
not decide on purchases or account suspensions. Feedback is voluntary. Server comparisons
require the listed comparison data. Your choices in the app and browser control the features you enable and the data you choose to send.

The tester sign-up is based on your **consent** (Art. 6(1)(a) GDPR), which you gave with the checkbox
in the form and can withdraw at any time.

## Request data deletion {#deletion}

**Want data from the TagCheck app (or extension) deleted from the server?** Send an email to
**info@tagcheck.info**. There is no sign-in or account, so I need something to find your data with:

1. Use the subject “TagCheck – delete data”.
2. For ads or assessment reports, include the **ad numbers**. For tester registration,
   write from the **email address** you used to sign up. For “Feedback & ideas”, include
   the approximate time, category and a short excerpt of your message if possible.
   Please leave out screenshots and private conversations.
3. I check whether the records can be identified and usually reply within 7 days.
   The normal response period is one month, subject to statutory exceptions.

**What is deleted:**

- for the ad numbers you name: the stored ad data (price, category, checksums of title and description,
  photo hashes, seller checksum, rough region), the sentence checksums and all feedback with snapshot
- for “Feedback & ideas”, the message if it can be identified reliably. Messages are
  not linked to an account or listing, so identification may be impossible.
- for the tester address you name: email address, sign-up time and language. I also remove you from the
  tester list in the Google Play Console.

IP hashes for request limits cannot be located using a listing number or tester
email address. They expire automatically. For possible web server logs, see “IP address”.

**In the browser**, use the controls described above for your version. Clearing the cache does not delete server records.

**In the Android app**, open **History** to delete individual entries or clear the entire
history. Turning off history deletes all entries after confirmation. In **Settings**,
choose **Clear cache and history** if history is enabled, or **Clear cache** otherwise.
This leaves server data and your original images untouched.

See “Retention” for scheduled cleanup of the active database.

## Retention

A daily cleanup task is scheduled for the active database. It removes expired records
on its next successful run. This task does not delete backup copies or technical logs.
These periods apply to the active database or the local storage specifically named below.

| Data | Deletion |
|---|---|
| Ad data and photo hashes | 365 days after the last check with sharing switched on |
| Sentence checksums | 365 days after the sentence was last sent with sharing enabled |
| Market price reports (with IP hash) | count for 24 hours, eligible for cleanup after 2 days |
| Feedback & ideas | eligible for cleanup at 179 days, excluded from the administration interface at 180 days |
| Feedback with snapshot (with IP hash) | 180 days after the last submission |
| Tester address (email, time, language) | after the test, automatic cleanup after 90 days |
| IP hash for the request limit | during the next daily clean-up, at the earliest after one hour |
| Earlier browser versions 2.0.0 and 2.0.1 and local app storage in Android 2.0.0 and 2.0.1 | Comparisons and search pages valid for 24 hours, search results per listing for 60 days, feedback markers for 180 days. See cleanup above |
| Browser version 2.0.2 | Results and feedback markers at most until session end. Automatic request limits last 60 days per listing and 24 hours per seller |
| Optional Android history | Up to 50 checks for up to 30 days, cleared by the next app launch after expiry |

## Disclosure to third parties

Other extension and app users receive the comparison results described above. See “Hosting and access controls” for the services involved in hosting, backups and monitoring. The comparison feature does not provide for transfers to advertising services or data brokers.

**Reverse image search:** only when you click **Lens**, **TinEye** or **Bing** does a new tab open
at the respective provider (Google, TinEye or Microsoft) and the photo address is sent there. Their
privacy policies then apply.

**Play Store test:** Google’s privacy policy also applies to addresses on the tester list in the
Google Play Console.

**Support the project:** the link in the settings and the popup only opens
https://ko-fi.com/tagcheck when clicked. No extension data is transmitted; the Ko-fi privacy
policy applies.

## Extension permissions

| Permission | Purpose |
|---|---|
| Access to `www.kleinanzeigen.de` | read the open ad, show the check result, search for similar ads for the price check, read the seller's other ads on a warning sign, from 2.0.1 read the loaded messages and sender roles in the open conversation once on request |
| Access to `img.kleinanzeigen.de` | load photos to calculate their checksums |
| Storage (`storage`) | settings, request limits, results and feedback markers as described under browser storage |

## Your rights

Under the General Data Protection Regulation you have the right of access, rectification, erasure,
restriction of processing and objection, as well as the right to lodge a complaint with a data
protection supervisory authority. There is no TagCheck account. For details of how we locate records, see
“Request data deletion”. You can turn off new contributions in Settings. Enabled comparisons continue. You can withdraw your consent to the tester sign-up at any time by email to
info@tagcheck.info.

Please use the contact details above for questions about stored information.

**Right to object:** Where processing relies on legitimate interests, you can object on
grounds relating to your particular situation by writing to info@tagcheck.info.
You also have the right to data portability where the legal conditions apply.
You may complain in particular to the supervisory authority where you normally live,
work or believe the infringement occurred.
