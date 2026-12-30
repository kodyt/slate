import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint, containerBackground, font, foregroundStyle,
  lineLimit, minimumScaleFactor, padding, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, createWidget, type LiveActivityEnvironment } from 'expo-widgets';
import { type activityProps, emptyGame } from './model';

// The widget runtime evaluates each layout in isolation. Keep style values local.
function NextGame(props: typeof emptyGame) {
  'widget';
  return (
    <VStack alignment="leading" spacing={6} modifiers={[
      containerBackground('#101318', 'widget'), widgetURL(props.url),
    ]}>
      <HStack>
        <Text modifiers={[foregroundStyle('#C6F64A'), font({ size: 15, weight: 'heavy' })]}>Slate</Text>
        <Spacer />
      </HStack>
      <Spacer />
      <Text modifiers={[foregroundStyle('#A4CBFF'), font({ size: 11, weight: 'bold' })]}>{props.label}</Text>
      <Text modifiers={[font({ size: 23, weight: 'heavy' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.62)]}>
        {props.matchup}
      </Text>
      <Text modifiers={[font({ size: 14, weight: 'medium' }), foregroundStyle('#D8DBE1'), lineLimit(1), minimumScaleFactor(0.75)]}>
        {props.tip}
      </Text>
    </VStack>
  );
}

function LiveGame(props: ReturnType<typeof activityProps>, environment: LiveActivityEnvironment) {
  'widget';
  const stale = environment.isStale;
  const away = stale ? props.away : props.away + ' ' + props.awayPoints;
  const home = stale ? props.home : props.home + ' ' + props.homePoints;
  const status = stale ? 'Open Slate to refresh' : props.stage;
  const large = [font({ size: 22, weight: 'bold' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.65)];
  const green = [font({ size: 13, weight: 'bold' }), foregroundStyle('#C6F64A')];
  const small = [font({ size: 12 }), foregroundStyle('#C4C9D2')];
  return {
    banner: (
      <VStack spacing={10} modifiers={[activityBackgroundTint('#101318'), padding({ all: 16 })]}>
        <HStack>
          <Text modifiers={green}>Slate</Text>
          <Spacer />
          <Text modifiers={small}>{props.updated}</Text>
        </HStack>
        <HStack>
          <Text modifiers={large}>{away}</Text>
          <Spacer />
          <Text modifiers={green}>{status}</Text>
          <Spacer />
          <Text modifiers={large}>{home}</Text>
        </HStack>
      </VStack>
    ),
    compactLeading: <Text modifiers={green}>{away}</Text>,
    compactTrailing: <Text modifiers={[font({ size: 13, weight: 'bold' })]}>{home}</Text>,
    minimal: <Text modifiers={green}>S</Text>,
    expandedLeading: <Text modifiers={large}>{away}</Text>,
    expandedTrailing: <Text modifiers={large}>{home}</Text>,
    expandedBottom: (
      <HStack>
        <Text modifiers={green}>{status}</Text>
        <Spacer />
        <Text modifiers={small}>{props.updated}</Text>
      </HStack>
    ),
  };
}

export const widget = createWidget('SlateNextGame', NextGame, emptyGame);
export const activity = createLiveActivity('SlateLiveGame', LiveGame);
