import { useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { usePreferences } from '../state/usePreferences';
import { Button, Sheet, clockDate, time } from './common';
import { colors as c, styles as s } from './theme';

const label = (minutes: number) => time(clockDate(minutes).getTime());

function Court() {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', right: -26, top: -36, opacity: 0.24 }}
    >
      <Svg width={172} height={184} viewBox="0 0 172 184">
        <G rotation={-22} origin="86,92" stroke={c.accent} strokeWidth={1.5} fill="none">
          <Rect x={22} y={-10} width={140} height={245} rx={3} />
          <Path d="M22 115H162M30 -10V13A62 62 0 0 0 154 13V-10M70 -10V39H114V-10M81 1H103" />
          <Circle cx={92} cy={39} r={17} />
          <Circle cx={92} cy={115} r={19} />
          <Circle cx={92} cy={7} r={4} />
        </G>
      </Svg>
    </View>
  );
}

export function Window({ summary }: { summary?: { full: number; partial: number } }) {
  const description = summary
    ? `${summary.full} full ${summary.full === 1 ? 'game' : 'games'} · ${summary.partial} partial`
    : '';
  const [open, setOpen] = useState(false);
  const { startMinutes, endMinutes } = usePreferences();
  const overnight = endMinutes < startMinutes;
  return (
    <>
      <Button
        onPress={() => setOpen(true)}
        accessibilityLabel={`Watch window, ${label(startMinutes)} to ${label(endMinutes)}${overnight ? ' the next day' : ''}. ${description}`}
        accessibilityHint="Edit your daily viewing times"
        style={[
          s.panel,
          s.between,
          {
            backgroundColor: '#20271C',
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: '#343F28',
            paddingVertical: summary ? 13 : 17,
          },
        ]}
      >
        <Court />
        <View style={{ gap: 7, flex: 1 }}>
          <View style={[s.row, { gap: 6 }]}>
            <Ionicons name="time-outline" size={17} color={c.accent} />
            <Text style={[s.label, { color: c.accent }]}>WATCH WINDOW</Text>
          </View>
          <Text style={[s.heading, { fontSize: 23 }]}>
            {label(startMinutes)} – {label(endMinutes)}
            {overnight && ' +1'}
          </Text>
          {summary && (
            <Text style={[s.small, { color: '#D0D9C2', fontWeight: '500' }]}>{description}</Text>
          )}
        </View>
        <View
          style={{
            width: 36,
            height: 36,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.accent,
            borderRadius: 18,
          }}
        >
          <Ionicons name="options-outline" size={21} color={c.bg} />
        </View>
      </Button>
      {open && <WindowEditor close={() => setOpen(false)} />}
    </>
  );
}

function WindowEditor({ close }: { close: () => void }) {
  const { startMinutes, endMinutes, setWindow } = usePreferences();
  const [values, setValues] = useState<[number, number]>([startMinutes, endMinutes]);
  const [start, end] = values;
  const invalid = start === end;
  return (
    <Sheet title="Watch window" close={close}>
      <Text style={s.small}>
        Set your daily availability in local time. This applies to all seven days.
      </Text>
      <WindowFields values={values} onChange={setValues} />
      <Button
        disabled={invalid}
        accessibilityState={{ disabled: invalid }}
        onPress={() => {
          setWindow(start, end);
          close();
        }}
        style={{ backgroundColor: invalid ? c.muted : c.accent, minHeight: 52, borderRadius: 18 }}
      >
        <Text style={[s.body, { color: c.bg }]}>Save window</Text>
      </Button>
    </Sheet>
  );
}

export function WindowFields({
  values,
  onChange,
}: {
  values: [number, number];
  onChange: (values: [number, number]) => void;
}) {
  const [field, setField] = useState(0);
  const [start, end] = values;
  const invalid = start === end;
  return (
    <>
      <View style={s.row}>
        {['Start', 'End'].map((title, i) => (
          <Button
            key={title}
            accessibilityState={{ selected: field === i }}
            onPress={() => setField(i)}
            style={{
              flex: 1,
              gap: 4,
              padding: 12,
              borderRadius: 15,
              backgroundColor: c.raised,
              borderWidth: 1,
              borderColor: field === i ? c.accent : c.raised,
            }}
          >
            <Text style={s.small}>{title}</Text>
            <Text style={s.body}>{label(values[i])}</Text>
          </Button>
        ))}
      </View>
      <DateTimePicker
        key={field}
        themeVariant="dark"
        mode="time"
        display="spinner"
        value={clockDate(values[field])}
        accessibilityLabel={field === 0 ? 'Start time' : 'End time'}
        onValueChange={(_, date) => {
          const next = date.getHours() * 60 + date.getMinutes();
          onChange(field === 0 ? [next, end] : [start, next]);
        }}
      />
      {invalid && <Text style={s.small}>Select a different start and end time.</Text>}
      {end < start && <Text style={s.small}>Your window ends the next day.</Text>}
    </>
  );
}
