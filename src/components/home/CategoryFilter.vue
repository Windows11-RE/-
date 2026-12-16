<script setup>
defineProps({
  categories: {
    type: Array,
    default: () => []
  },
  modelValue: {
    type: String,
    default: 'all'
  }
})

const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="category-filter">
    <button
      class="filter-btn"
      :class="{ active: modelValue === 'all' }"
      data-category="all"
      @click="emit('update:modelValue', 'all')"
    >
      全部
    </button>
    <button
      v-for="category in categories"
      :key="category"
      class="filter-btn"
      :class="{ active: modelValue === category }"
      :data-category="category"
      @click="emit('update:modelValue', category)"
    >
      {{ category }}
    </button>
  </div>
</template>
