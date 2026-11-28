// Client-side Jaspr island: a "Contact us" form with NO backend.
// Nothing is sent anywhere; submitting only shows a "Thanks, coming soon" state.
import 'package:jaspr/client.dart';
import 'package:jaspr/dom.dart';

void main() {
  runApp(const ContactForm(), attachTo: '#contact-root');
}

class ContactForm extends StatefulComponent {
  const ContactForm({super.key});

  @override
  State<ContactForm> createState() => _ContactFormState();
}

class _ContactFormState extends State<ContactForm> {
  bool submitted = false;
  String name = '';
  String interest = 'Communities';
  String message = '';

  @override
  Component build(BuildContext context) {
    if (submitted) {
      return div(classes: 'thanks', attributes: {'role': 'status'}, [
        h3([Component.text('Thanks, coming soon')]),
        p([
          Component.text(
              'This is a demo, so nothing was sent or saved. Refuge is not live yet and there is no sign-up or contact backend.'),
        ]),
        button(
          classes: 'btn',
          type: ButtonType.button,
          events: events(onClick: () => setState(() {
                submitted = false;
                name = '';
                message = '';
              })),
          [Component.text('Back to the form')],
        ),
      ]);
    }
    return form(
      classes: 'contact-form',
      attributes: {'aria-describedby': 'contact-note'},
      events: {
        'submit': (e) {
          e.preventDefault();
          setState(() => submitted = true);
        },
      },
      [
        label(attributes: {'for': 'c-name'}, [Component.text('Your name')]),
        input(
          id: 'c-name',
          type: InputType.text,
          name: 'name',
          value: name,
          attributes: {'required': 'required', 'autocomplete': 'off'},
          onInput: (String v) => name = v,
        ),
        label(attributes: {'for': 'c-interest'}, [Component.text('I am interested in')]),
        select(
          id: 'c-interest',
          name: 'interest',
          onChange: (List<String> v) => interest = v.isEmpty ? interest : v.first,
          [
            for (final o in const [
              'Communities',
              'Video',
              'Courses',
              'A golf club',
              'A running club',
              'A church or group',
              'Something else',
            ])
              option(value: o, selected: o == interest, [Component.text(o)]),
          ],
        ),
        label(attributes: {'for': 'c-msg'}, [Component.text('Message')]),
        textarea(
          id: 'c-msg',
          name: 'message',
          rows: 4,
          onInput: (String v) => message = v,
          [Component.text(message)],
        ),
        p(id: 'contact-note', classes: 'muted', [
          Component.text('Demo only: this form has no backend. Nothing you type leaves your browser.'),
        ]),
        button(classes: 'btn', type: ButtonType.submit, [Component.text('Send (demo)')]),
      ],
    );
  }
}
