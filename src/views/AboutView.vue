<script setup>
const contacts = ['QQ:3970992907', 'QQ邮箱: 2949074170@qq.com', 'Bilibili:Firefly_Win11RE']

const groups = [
  'Win11_REの游戏交流群:458189344',
  'Win11_REの资源下载/计算机科学与技术交流群:893357559',
  'Win11_REの教学IWB/智慧黑板/桌面运维交流群:1061859439',
  'Win11_REの信创国产化软硬件技术交流群:1034629566'
]
</script>

<template>
  <article class="about-content">
    <div class="about-header">
      <div class="about-avatar" aria-hidden="true">W</div>
      <div class="about-intro">
        <span class="about-kicker">About Me</span>
        <h2>关于</h2>
        <p>您好，欢迎来到Firefly_Win11RE的个人网站！</p>
        <p>一位成分复杂的UP，不定时更新。</p>
      </div>
    </div>

    <div class="about-grid">
      <section class="about-panel">
        <h3>联系方式</h3>
        <ul class="contact-list">
          <li v-for="item in contacts" :key="item">{{ item }}</li>
        </ul>
      </section>

      <section class="about-panel">
        <h3>交流群（QQ）</h3>
        <ul class="contact-list">
          <li v-for="item in groups" :key="item">{{ item }}</li>
        </ul>
      </section>
    </div>
  </article>
</template>
