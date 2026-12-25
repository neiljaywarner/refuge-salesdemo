# Early access requests, in plain language

This page is for the person who receives requests from the Refuge sales demo. It does not describe how the software is built. That is in [the technical note](early-access.md).

## What a visitor can do

On the home, product, and pricing pages, the **Start a pilot (Coming soon)** buttons show a short Coming soon toast, while the **Request early access** link and `/contact/` or `/waitlist/` paths open the dedicated contact page. The waitlist address is the same page.

The page says a pilot is proposed at **$49 a month** per community. It also says nothing is for sale yet, and the form does not ask for a card.

The form asks for four things:

- their name
- their role or interest
- their community's name
- an email address where we can reply

They can also write directly:

- **sales@refugesite.com** for a pilot or for pricing
- **support@refugesite.com** for help

Those two addresses are on the contact page, the waitlist page, and the footer of every page. They are role addresses, not a personal inbox. Porkbun forwards them to Neil's Gmail. This note does not name that Gmail address.

## What the visitor sees

**If you have not turned the form on,** the page says contact is coming soon. A button only shows a short note: "Contact is coming soon. Thanks for your interest!" Nothing is saved and nothing is sent.

**If the form is on and the request arrives,** the page says the request was received, and that nothing was charged. It does not show your inbox address.

**If the form stops the request before sending,** the page says nothing was sent. The visitor can fix the problem and try again.

**If the browser or the delivery service loses the connection,** the page says it could not confirm delivery. Check the inbox before asking the visitor to try again.

**If two channels are configured and only one confirms receipt,** the page asks the visitor to avoid sending a duplicate.

## Where the request goes

Mail sent to sales@refugesite.com or support@refugesite.com is forwarded by Porkbun to Neil's Gmail. The form does not send to those addresses by itself.

You choose one place to receive form requests, and you keep that choice on the server:

- a private notification, such as the ntfy app, Slack, or Discord, or
- an email inbox, sent through Resend

Resend is optional and is not set up. The private destination stays in a file on the server. It is not on the website.

When deployment turns on server storage, each successfully delivered request is also appended to a private log on the server. That log includes the visitor's reply address. If storage is unavailable, delivery can still succeed without it. Do not publish the log.

## How you check requests

- Open the ntfy topic, Slack channel, Discord channel, or email inbox you configured.
- To see how many requests were stored, without printing the addresses, from your Mac:

```bash
ssh refuge-vps 'docker exec refuge-salesdemo-contact wc -l /data/submissions.jsonl'
```

## Turning it on or off

The form stays on Coming soon until the server has a place to send requests.

If it is already on and you want Coming soon again, remove the delivery settings from the server file and deploy again. Leaving that file in place keeps the form on.

Do not put a personal email address on the website, and do not commit the server file to git. sales@refugesite.com and support@refugesite.com are the only addresses the site should show.
