declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    INVITE_SIGNING_KEY?: string;
    OWNER_EMAIL_HASH?: string;
  }
}
