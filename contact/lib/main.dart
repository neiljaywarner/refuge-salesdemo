// Optional Jaspr island. The live early-access form is the static HTML in
// #contact-root plus src/site.js. build.mjs does not load this island.
// If the static form is already on the page, leave it alone.
import 'dart:html' as html;
import 'package:jaspr/client.dart';
import 'package:jaspr/dom.dart';

void main() {
  final root = html.document.querySelector('#contact-root');
  if (root == null) return;
  if (root.querySelector('#contact-form') != null) return;
  runApp(const ContactSoon(), attachTo: '#contact-root');
}

class ContactSoon extends StatelessComponent {
  const ContactSoon({super.key});

  @override
  Component build(BuildContext context) {
    return div(classes: 'coming-soon-card', [
      h2([Component.text('Contact is coming soon')]),
      p([
        Component.text(
            'This deploy is not collecting messages yet. Nothing you click will be sent, and no email address is listed here.'),
      ]),
      a(
        href: '/contact/',
        classes: 'btn js-contact-soon',
        [Component.text('Coming soon')],
      ),
    ]);
  }
}
