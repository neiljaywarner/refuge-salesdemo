// Optional client-side Jaspr island for the salesdemo coming-soon contact CTA.
// There is no backend and no public email. The button is a "Coming soon"
// control; site.js shows the toast, and nothing is sent or stored.
import 'package:jaspr/client.dart';
import 'package:jaspr/dom.dart';

void main() {
  runApp(const ContactSoon(), attachTo: '#contact-root');
}

class ContactSoon extends StatelessComponent {
  const ContactSoon({super.key});

  @override
  Component build(BuildContext context) {
    return div(classes: 'coming-soon-card', [
      h2([Component.text('Coming soon')]),
      p([
        Component.text(
            'Contact and the waitlist are not open yet. No email address is listed here, and nothing you click will be sent.'),
      ]),
      a(
        href: '/waitlist/',
        classes: 'btn js-contact-soon',
        [Component.text('Coming soon')],
      ),
    ]);
  }
}
