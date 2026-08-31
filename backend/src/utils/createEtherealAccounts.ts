import nodemailer from "nodemailer";

// Run with: npm run seed:ethereal -- <count>
// Prints creds you can paste into POST /senders (or a DB seed) for testing.
async function main() {
  const count = parseInt(process.argv[2] ?? "2", 10);
  for (let i = 0; i < count; i++) {
    const account = await nodemailer.createTestAccount();
    console.log(`--- Ethereal sender ${i + 1} ---`);
    console.log(JSON.stringify(
      {
        fromEmail: account.user,
        smtpHost: account.smtp.host,
        smtpPort: account.smtp.port,
        smtpUser: account.user,
        smtpPass: account.pass,
      },
      null,
      2
    ));
  }
}

main();
