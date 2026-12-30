import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { teams } from '../../data/teams';
import type { Team } from '../../domain';
import { usePreferences } from '../../state/usePreferences';
import { Button, Empty, Page } from '../../ui/common';
import { Mark } from '../../ui/Games';
import { colors as c, styles as s } from '../../ui/theme';

function TeamGroup({
  title,
  teams,
  followed,
}: {
  title: string;
  teams: Team[];
  followed: boolean;
}) {
  const { toggleFavorite } = usePreferences();
  if (!teams.length) return null;
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.heading}>
        {title} <Text style={s.small}>{teams.length}</Text>
      </Text>
      <View style={[s.panel, { paddingVertical: 6, paddingRight: 8, gap: 0 }]}>
        {teams.map((team, i) => (
          <View key={team.id}>
            {i > 0 && <View style={s.divider} />}
            <View style={[s.row, { gap: 4 }]}>
              <Button
                accessibilityLabel={team.name}
                accessibilityHint="Open team schedule"
                onPress={() => router.push({ pathname: '/teams/[id]', params: { id: team.id } })}
                style={[s.row, { flex: 1, paddingVertical: 12 }]}
              >
                <Mark team={team} />
                <Text style={[s.body, { flex: 1 }]}>{team.name}</Text>
                <Ionicons name="chevron-forward" size={15} color={c.muted} />
              </Button>
              <Button
                accessibilityLabel={`${followed ? 'Unfollow' : 'Follow'} ${team.name}`}
                accessibilityState={{ selected: followed }}
                onPress={() => toggleFavorite(team.id)}
                style={{ width: 48 }}
              >
                <Ionicons
                  name={followed ? 'star' : 'star-outline'}
                  size={22}
                  color={followed ? c.accent : c.muted}
                />
              </Button>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function Teams() {
  const { favoriteTeamIds } = usePreferences();
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visible = teams.filter((team) =>
    `${team.name} ${team.abbreviation}`.toLowerCase().includes(query),
  );
  const favorites = visible.filter((team) => favoriteTeamIds.includes(team.id));
  const others = visible.filter((team) => !favoriteTeamIds.includes(team.id));
  return (
    <Page>
      <Text accessibilityRole="header" style={s.title}>
        Teams
      </Text>
      <View style={[s.row, { backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 14 }]}>
        <Ionicons name="search" size={19} color={c.muted} accessibilityElementsHidden />
        <TextInput
          accessibilityLabel="Search NBA teams"
          placeholder="Search NBA teams"
          placeholderTextColor={c.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          value={search}
          onChangeText={setSearch}
          style={{ color: c.text, flex: 1, minHeight: 48, fontSize: 17, paddingVertical: 10 }}
        />
      </View>
      {!visible.length && (
        <Empty title="No teams found" hint="Try a city, team name or abbreviation." />
      )}
      <TeamGroup title="Favorites" teams={favorites} followed />
      <TeamGroup
        title={favorites.length ? 'Other teams' : query ? 'Results' : 'All teams'}
        teams={others}
        followed={false}
      />
    </Page>
  );
}
