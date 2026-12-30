import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { teams } from '../data/teams';
import { useEditFailed, usePreferences, useSaving } from '../state/usePreferences';
import { Button } from './common';
import { TeamButton } from './Games';
import { colors as c, styles as s } from './theme';
import { WelcomeArt } from './WelcomeArt';
import { WindowFields } from './Window';
import { Wordmark } from './Wordmark';

function TeamChoices() {
  return (
    <View style={s.panel}>
      {teams.map((team) => (
        <TeamButton key={team.id} team={team} />
      ))}
    </View>
  );
}

export function Onboarding() {
  const [step, setStep] = useState(0);
  const { favoriteTeamIds, startMinutes, endMinutes, setWindow, completeOnboarding } =
    usePreferences();
  const [values, setValues] = useState<[number, number]>([startMinutes, endMinutes]);
  const [saveFailed, setSaveFailed] = useState(false);
  const saving = useSaving();
  const editFailed = useEditFailed();
  const disabled = saving || (step === 2 && values[0] === values[1]);
  const count = favoriteTeamIds.length;

  async function next() {
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    setSaveFailed(false);
    try {
      await completeOnboarding();
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <SafeAreaView style={{ backgroundColor: c.bg, flex: 1, paddingHorizontal: 22 }}>
      <View style={[s.between, { paddingVertical: 14 }]}>
        {step === 0 ? (
          <Wordmark />
        ) : (
          <Button
            disabled={saving}
            onPress={() => setStep(step - 1)}
            accessibilityLabel="Back"
            style={{ width: 44, borderRadius: 22, backgroundColor: c.card }}
          >
            <Ionicons name="chevron-back" color={c.text} size={22} />
          </Button>
        )}
        <View accessible accessibilityLabel={`Step ${step + 1} of 3`} style={[s.row, { gap: 5 }]}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{
                width: 24,
                height: 5,
                borderRadius: 3,
                backgroundColor: i <= step ? c.accent : c.line,
              }}
            />
          ))}
        </View>
      </View>
      <ScrollView
        key={step}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingVertical: 16,
          gap: 18,
          justifyContent: step === 0 ? 'space-evenly' : 'flex-start',
        }}
      >
        {step === 0 && (
          <>
            <WelcomeArt />
            <View style={{ gap: 14 }}>
              <Text style={[s.label, { color: c.accent }]}>WELCOME TO SLATE</Text>
              <Text
                accessibilityRole="header"
                style={[s.title, { fontSize: 42, letterSpacing: -1.7 }]}
              >
                Your time.{'\n'}Your games.
              </Text>
              <Text style={[s.small, { fontSize: 17, lineHeight: 25 }]}>
                Find NBA games that fit your free time, from tipoff to the final buzzer.
              </Text>
            </View>
          </>
        )}
        {step === 1 && (
          <>
            <Text accessibilityRole="header" style={s.title}>
              Pick your teams
            </Text>
            <Text style={[s.small, { fontSize: 16, lineHeight: 23 }]}>
              Tap to put your favorites first. You can always change them in Teams.
            </Text>
            <TeamChoices />
          </>
        )}
        {step === 2 && (
          <>
            <Text accessibilityRole="header" style={s.title}>
              When are you free?
            </Text>
            <Text style={[s.small, { fontSize: 16, lineHeight: 23 }]}>
              Set your daily watch window in local time. You can adjust it anytime on Home.
            </Text>
            <View pointerEvents={saving ? 'none' : 'auto'} style={s.panel}>
              <WindowFields
                values={values}
                onChange={(nextValues) => {
                  setValues(nextValues);
                  if (nextValues[0] !== nextValues[1]) setWindow(...nextValues);
                }}
              />
            </View>
          </>
        )}
      </ScrollView>
      <View style={{ paddingVertical: 12, gap: 10 }}>
        {editFailed && !saveFailed && (
          <Text accessibilityRole="alert" style={s.small}>
            Changes haven’t saved yet. We’ll try again when you finish.
          </Text>
        )}
        {step === 2 && saveFailed && (
          <Text accessibilityRole="alert" style={s.small}>
            Couldn’t save your preferences. Tap Finish to retry.
          </Text>
        )}
        <Button
          disabled={disabled}
          accessibilityState={{ disabled, busy: saving }}
          onPress={next}
          style={[
            s.row,
            {
              backgroundColor: disabled ? c.muted : c.accent,
              minHeight: 56,
              borderRadius: 18,
              padding: 12,
            },
          ]}
        >
          <Text style={[s.body, { color: c.bg, flexShrink: 1, textAlign: 'center' }]}>
            {step === 0
              ? 'Get started'
              : step === 1
                ? count
                  ? `Continue (${count})`
                  : 'Skip for now'
                : saving
                  ? 'Saving…'
                  : 'Finish'}
          </Text>
          {step < 2 && (
            <Ionicons
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              name="arrow-forward"
              size={20}
              color={c.bg}
            />
          )}
        </Button>
      </View>
    </SafeAreaView>
  );
}
