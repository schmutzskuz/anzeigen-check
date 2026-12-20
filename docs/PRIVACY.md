# Privacy policy – TagCheck

Last updated: 20 December 2026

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

- The extension reads the ad you have opened yourself. For the **price check** it reads one page
  of Kleinanzeigen search results once when you open an ad. It reads the page with the **seller's
  other ads** only on a **warning sign** or when you click. You can switch the automatic requests
  off (see below).
- TagCheck receives listing IDs, hashes and basic listing details for comparisons. Only
  explicit assessment feedback includes a snapshot with the title and description.
  These texts may contain personal data. With “Feedback & ideas”, the developer receives
  your category and message instead.
- Registration for the Google Play test has closed. See “Tester sign-up” for details
  about the former registration process.
- There is no user account, advertising or tracking. We do not sell data.
  See the section on sharing with third parties for comparison results, reverse image
  searches you start yourself and tester registration.
- Stored ad data is deleted when the ad has not been checked with sharing enabled for **365 days**. See “Request data deletion”
  for instructions on how to submit a request.
- The **Android app** sends the same data as the extension; the differences are described in the
  section “Android app”.

## Limited Use of extension data

TagCheck uses extension data to check listings, prevent abuse and
process feedback you choose to send. Only the comparison results specified below
are shared with other users. The data is not used for advertising or credit decisions.

## Firefox data permissions

To compare listings, TagCheck needs Firefox permissions for **website content**
and **browsing activity**. The listing ID identifies the listing you check.
TagCheck does not access the Firefox history database. Turning off “Share anonymous hashes”
stops new comparison data from being stored on the server.
Comparison requests continue. Technical data used to run the service is described below.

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

The extension's local storage contains:

- your settings (language, "share anonymous hashes", automatic price check on or off, the server
  address in the developer version),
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

Expired entries are removed during a later check or search. You can delete the results at once in
the settings under **Advanced** with **Clear cache**. This leaves your recorded assessment feedback choice
and its timestamp in place. When you remove the extension, the browser
deletes all of this data.

## Price check (searching for similar ads)

The extension calls the Kleinanzeigen search in your browser with a few words from the title,

- **automatically** once when you open an ad (only for the visible tab, at most once per ad, even
  if the attempt fails), or
- when you click **Search similar listings** in the panel.

You can switch the automatic request off in the settings with **Run the price check
automatically** (default: on); the search then only runs when you click.

To keep requests to a minimum, the extension remembers each search for 24 hours and reuses it for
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
offered as new and whether they are devices – in your browser. Each seller is requested at most
once in 24 hours; the same minimum interval as for the search applies.

The extension also loads the preview image of each of these ads from `img.kleinanzeigen.de`
(without cookies), calculates a checksum in your browser and asks the server **in a single
request** whether these photos appear with other sellers. Only the following is sent: platform,
number of the open ad, seller hash (see below), up to 50 photo checksums and the numbers of the
listed ads so that they do not count as matches. The image query stores no comparison records for this list.
With sharing enabled, a separate text comparison can store ad IDs and sentence hashes.

## What is sent to the server

The store version of the extension compares with the server `https://api.tagcheck.info` (encrypted
connection). For an open ad it sends:

| Data | Explanation |
|---|---|
| Platform and ad ID | e.g. "kleinanzeigen" and the number of the ad |
| Seller hash | SHA-256 of platform, seller name and "active since" date |
| Title hash and description hash | checksums from which the text cannot be recovered |
| Title word hashes | one checksum per word of the ad title (at most 20), without order |
| Sentence checksums | one checksum per longer sentence of the description (8 words or more, without numbers, title words, specification lines and common phrases, at most 30), plus a checksum of the seller's user number (SHA-256). With "share anonymous hashes" also the same checksums from the text excerpts of similar ads found and of the seller's other ads (at most 8 sentences per ad) – without additional requests. The text itself is not transmitted |
| Market price | a checksum of the search query and category; with "share anonymous hashes", after your own search, also the median found (in cents) and the number of comparison offers |
| Variant and exclusion words | only if a variant was detected in the description: checksums of the search words and of words such as "Tausch" (swap) or "Hülle" (case); not stored |
| Photo hashes | one short checksum per checked photo of the open ad (up to 10) |
| Price | in cents |
| Category | e.g. "Elektronik > Konsolen" |
| Postcode | only the first two digits |
| Share yes/no | your "share anonymous hashes" setting |

The hashes are **pseudonyms**, not complete anonymisation: anyone who already knows a seller's
name and "active since" date can recalculate the corresponding hash. Likewise it can be checked
whether an already known photo or sentence matches a stored hash; a photo or sentence cannot be
recovered from the checksums alone. The title word hashes can be reversed with a word list; they
reveal which words the (already public) ad title contains, but not their order.

The **Test connection** button in the settings only sends a test request without ad data.

## What the server stores

**"Share anonymous hashes" switched on (default):** the server stores the ad data listed above as
well as the time of the first and last check. It stores a market price report together with the
IP hash (see below), so that it only counts once a second user has reported a similar value; per
search query and user only the latest report counts.

**Switched off:** the server only uses the data for the comparison and does not store it.

Regardless of this setting, the server processes technical data for rate limiting and may keep
server logs. This setting does not control voluntary feedback.

Anyone checking an ad receives from the server the numbers of other ads with similar photos or
texts, for similar photos also their stored price, which of their own photos they match, whether
they come from the same seller as the checked ad or from each other (without the seller hash),
whether the checked ad has been known for longer, and a comparison price. If a variant was
detected, it also returns the number and price of up to 50 ads in the same category whose title
contains all words of the variant. For sentence checksums, you receive how many other sellers use
the same sentence and up to three ad numbers. The server only returns a market price once at least
two different users have reported matching values, and then provides their average, the average number of comparable offers,
the number of matching reports and information about their age.

### IP address

To protect against abuse (at most 60 requests per minute), for the market price reports and for
feedback (one per ad and user, at most 30 per day), the
software stores a hash of your IP address and a secret value, never the IP address itself. The
entries for the request limit are deleted during the daily clean-up once they are older than one
hour. The rate limit, market reports and assessment feedback use the same IP hash.
These entries can therefore be linked. Several people may use the same IP address.

Independently of this, the web server running the software may keep the usual access and error
logs containing the IP address, time, requested address and browser identification. They serve
secure operation.

### Hosting and access controls

TagCheck uses a server hosted by STRATO. The extension sends data to the TagCheck API
over HTTPS. Retrieving feedback and tester email addresses through the administration
interface requires a separate access key. IP hashes are pseudonymous.
HTTPS protects data in transit. The database itself does not currently encrypt
stored data. TagCheck does not add its own encryption to local
extension storage.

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

At the top of every result, right below the score, you can give feedback with **“Looks right”** or **“Wrong assessment”**; for
“Wrong assessment” you choose “too strict”, “too lenient” or “other” and may add a comment (at most
300 characters). Only then – that is, only when you click – the following is transmitted:

- ad number, the score shown, the reasons (IDs and points), your choice and your comment,
- platform (Chrome including Edge, Firefox or Android) and TagCheck version,
- a **snapshot of the ad**, so that the assessment can be traced even after the ad has been
  deleted: title, price (including an earlier one) and price type, posting date, category,
  item condition, description, photo count and hashes of checked photos, whether the only photo is a product image,
  badges, shipping or pickup, “Sicher bezahlen”, the account's “active since” date, private or
  commercial, imprint, number of ads and ratings, whether the seller name is generic (e.g. “Privat”),
  and the result of the price check (median price, number of offers, search words),
- the **numbers of the ads** that TagCheck found as the counterpart of an identical photo, text or
  sentence (at most 10 per list), with the distance between the photo checksums and the kind of
  match. These are only public ad numbers, no names or other details about people.

Photos are not sent. Seller name, user number, postcode and town are not separate fields
in assessment feedback. The title, description or search terms may include such information.
Please do not write personal details in the comment.

The server stores one feedback entry per ad and IP hash. New feedback with the same combination
replaces the previous entry. Texts are stored without HTML. Feedback is only used to
find wrong assessments and to improve the rules by hand. It never changes an assessment
automatically and is not shared with other users. The controller may check the listing and
save a status and an internal note with the report. This does not extend the retention period. Daily cleanup deletes entries more than
**180 days** after their last submission.

The “share anonymous hashes” setting does not matter here: you explicitly send each feedback
yourself.

## Website tagcheck.info

The website https://tagcheck.info sets no cookies, contains no tracking or analytics and loads
nothing from other servers (no external fonts, scripts or images). Visiting it only produces the
usual web server access logs described above. Links to the stores, to GitHub (download of the Android
app) or to Ko-fi only open the provider's page when clicked; their privacy policies then apply.

## Tester sign-up for the Play Store test

Website registration is closed. If you voluntarily signed up using the former form, the
following information still applies to the data sent to api.tagcheck.info with your **consent**.

- **What is stored:** the email address of your Google account, the time of the sign-up and the
  language of the page (German or English). No IP address is stored; for protection against abuse
  only the IP hash of the request limit applies (see “IP address”).
- **Purpose:** the address is used solely to add you to the tester list in the Google Play Console so
  that you can take part in the test, and to send you a one-time email with the link to join as soon as
  the test is unlocked for you. You will not get any other emails (e.g. advertising or newsletters).
- **Disclosure:** by adding you to the tester list, Google (Google Play) processes your address under
  its own privacy policy. I do not pass it on otherwise.
- **Deletion:** at the latest when the test ends I delete all addresses on the server; a daily
  clean-up deletes them after 90 days in any case. I then also remove you from the tester list in
  the Play Console.
- **Withdrawal:** you can withdraw your consent at any time with an email to info@tagcheck.info; I
  then delete your address (also from the tester list). Processing that has already taken place is not
  affected.
- **Protection against abuse:** the form has a hidden field that only programs fill in, and a limit
  on new entries per hour. Addresses entered twice are ignored.

## Android app

The Android app “TagCheck” checks an ad that you send to it from the Kleinanzeigen app via
**Share → TagCheck**, or whose link or number you paste. It uses the same rules and sends **the
same checksums and limited details as the extension** for regular comparisons. A snapshot is sent
only when you explicitly report an assessment. With “Feedback & ideas”, you send your own message
and category instead. There is no account, advertising, tracking, analytics or crash reporting service.

Differences from the extension:

- The app loads the page of the shared ad itself from `www.kleinanzeigen.de`, directly from your
  phone and therefore with your IP address, and reads it on the phone. It fetches search results
  and the seller's “all ads” page in the same way as the extension, with the same intervals and
  caches.
- These requests are made **without cookies** and without your Kleinanzeigen login. Kleinanzeigen
  sees your IP address and a browser identifier. So that Kleinanzeigen delivers the complete page,
  the app identifies itself as a desktop browser.
- The server is fixed (`api.tagcheck.info`). The app identifies itself there with the ID
  `android-app://info.tagcheck.app`.
- The app stores the same data locally on the phone as the extension does in the browser (see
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

Processing is based on Art. 6(1)(f) GDPR. The legitimate interest is to warn buyers and sellers
about fraud and to protect the service from abuse. Regular comparisons use only checksums and the
limited details described above. You explicitly send feedback to help review assessments,
investigate technical problems and evaluate suggestions.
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
3. I delete the data and confirm by email, usually within 7 days and at the latest within one month.

**What is deleted:**

- for the ad numbers you name: the stored ad data (price, category, checksums of title and description,
  photo hashes, seller checksum, rough region), the sentence checksums and all feedback with snapshot
- for “Feedback & ideas”, the message if it can be identified reliably. Messages are
  not linked to an account or listing, so identification may be impossible.
- for the tester address you name: email address, sign-up time and language. I also remove you from the
  tester list in the Google Play Console.

IP hashes for request limits cannot be located using a listing number or tester
email address. They expire automatically. For possible web server logs, see “IP address”.

**On your device**, open **History** to delete individual entries or clear the entire
history. Turning off history deletes all entries after confirmation. In **Settings**,
choose **Clear cache and history** if history is enabled, or **Clear cache** otherwise.
This leaves server data and your original images untouched.

**Automatic deletion periods** (even without a request):

- Ad data and photo hashes: **365 days** after the last check with sharing enabled
- Feedback with snapshot: **180 days** after the last submission
- Feedback & ideas: up to **180 days** after receipt
- Tester addresses: after the Play Store test ends, at the latest after **90 days**

All periods are listed under “Retention”.

## Retention

A daily cleanup task is scheduled for the active database. It removes expired records
on its next successful run. This task does not delete backup copies or technical logs.

| Data | Deletion |
|---|---|
| Ad data and photo hashes | 365 days after the last check with sharing switched on |
| Sentence checksums | 365 days after the sentence was last transmitted |
| Market price reports (with IP hash) | count for 24 hours, deleted after 2 days |
| Feedback & ideas | up to 180 days after receipt |
| Feedback with snapshot (with IP hash) | 180 days after the last submission |
| Tester address (email, time, language) | after the Play Store test ends, at the latest after 90 days |
| IP hash for the request limit | during the next daily clean-up, at the earliest after one hour |
| Server comparison results in the browser | invalid after 24 hours, see above |
| Search results in the browser | invalid after 60 days, see above |

## Disclosure to third parties

The server only passes stored data on to users of the extension and the app as a check result in the form
described above. No data is sold or used for advertising.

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
| Access to `www.kleinanzeigen.de` | read the open ad, show the check result, search for similar ads for the price check, read the seller's other ads on a warning sign |
| Access to `img.kleinanzeigen.de` | load photos to calculate their checksums |
| Storage (`storage`) | settings, cache and search results |

## Your rights

Under the General Data Protection Regulation you have the right of access, rectification, erasure,
restriction of processing and objection, as well as the right to lodge a complaint with a data
protection supervisory authority. There is no TagCheck account. For details of how we locate records, see
“Request data deletion”. Turning off "share anonymous hashes" stops storage of new comparison
data. Comparisons remain active. You can withdraw your consent to the tester sign-up at any time by email to
info@tagcheck.info.
