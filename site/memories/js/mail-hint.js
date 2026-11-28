// mail-hint.js: what to say while someone waits for a sign-in or confirmation email.
// Yahoo and AOL (and some work mail) often hold or drop these emails, so say so up front.
const SLOW_MAIL = /@(yahoo|ymail|rocketmail|aol|aim|verizon|att|sbcglobal)\./i;
export function slowMailHint(email) {
  return SLOW_MAIL.test(String(email))
    ? 'Yahoo and AOL often hold these emails for a while or drop them. If nothing comes in a couple of minutes, look in Spam, or go back and use Continue with Google or Microsoft instead.'
    : 'Nothing in a couple of minutes? Look in Spam or Junk, or go back and use Continue with Google or Microsoft instead.';
}

