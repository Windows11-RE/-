<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <header>
    <nav class="container">
      <h1 class="logo">
        <router-link to="/">SYSTEM_Win11_RE的个人网站</router-link>
      </h1>
      <ul class="nav-links" id="nav-links">
        <li>
          <router-link to="/" :class="{ active: route.name === 'home' }">首页</router-link>
        </li>
        <li>
          <router-link to="/about" :class="{ active: route.name === 'about' }">关于</router-link>
        </li>
      </ul>
    </nav>
  </header>
</template>
