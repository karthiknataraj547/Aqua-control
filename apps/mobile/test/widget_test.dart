import 'package:flutter_test/flutter_test.dart';
import 'package:aquacontrol_mobile/main.dart';

void main() {
  testWidgets('AquaControlApp boots without crashing', (WidgetTester tester) async {
    await tester.pumpWidget(const AquaControlApp());
    await tester.pump();
    expect(find.byType(AquaControlApp), findsOneWidget);
  });
}
