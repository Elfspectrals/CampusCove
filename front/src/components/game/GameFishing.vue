<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { actionKeyLabels } from '../../config/keybindings'
import { fishPreviewUrl, type FishingState } from '../../game/fishing/fishing'
import { RARITY_META } from '../../game/rarity'

/** Small panel at the bottom of the screen while fishing. It only shows the state, the logic is in useFishing. */
const props = defineProps<{ state: FishingState }>()
const { t } = useI18n()
const key = computed(() => actionKeyLabels('interact')[0] ?? '')
</script>

<template>
  <section
    v-if="props.state.phase !== 'idle'"
    class="cc-hud pointer-events-none absolute bottom-28 left-1/2 z-10 flex w-[min(22rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col items-center gap-1 px-4 py-3 text-center"
    aria-labelledby="fishing-title"
  >
    <h2 id="fishing-title" class="m-0 text-[11px] font-extrabold uppercase tracking-[0.18em] text-pool">{{ t('fishing.title') }}</h2>

    <p v-if="props.state.phase === 'waiting'" class="m-0 text-sm font-bold text-fog" role="status">{{ t('fishing.waiting') }}</p>

    <p v-else-if="props.state.phase === 'biting'" class="m-0 animate-cc-pop font-display text-2xl text-sun" role="status">
      {{ t('fishing.biting', { key }) }}
    </p>

    <template v-else-if="props.state.phase === 'caught'">
      <img :src="fishPreviewUrl(props.state.fish)" alt="" class="h-24 w-24 animate-cc-pop object-contain" />
      <p class="m-0 text-sm font-bold text-fog" role="status">{{ t('fishing.caught', { fish: t(`fishing.names.${props.state.fish.key}`) }) }}</p>
      <p class="m-0 text-xs font-extrabold" :style="{ color: RARITY_META[props.state.fish.rarity].color }">
        {{ RARITY_META[props.state.fish.rarity].label }}
      </p>
      <p class="m-0 text-[11px] text-mist">{{ t('fishing.released') }}</p>
    </template>

    <p v-else class="m-0 text-sm font-bold text-coral" role="status">{{ t(`fishing.missed.${props.state.reason}`) }}</p>
  </section>
</template>
