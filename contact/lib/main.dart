// Optional Jaspr island. The live early-access form is the static HTML in
// #contact-root plus src/site.js. build.mjs does not load this island.
// If the static form is already on the page, leave it alone.
import 'package:jaspr/client.dart';
import 'package:jaspr/dom.dart';
import 'package:web/web.dart';

void main() {
  final root = document.querySelector('#contact-root');
  if (root == null || root.querySelector('#contact-form') != null) return;
  runApp(const ContactSoon(), attachTo: '#contact-root');
}

class ContactSoon extends StatelessComponent {
  const ContactSoon({super.key});

  @override
  Component build(BuildContext context) => const div(classes: 'coming-soon-card', [
    h2([.text('Contact is coming soon')]),
    p([.text('This site is not collecting messages yet. Nothing you click will be sent.')]),
    a(href: '/contact/', classes: 'btn js-contact-soon', [.text('Coming soon')]),
  ]);
}
