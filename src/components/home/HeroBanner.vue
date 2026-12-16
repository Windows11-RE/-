<template>
  <section class="hero">
    <div class="hero-copy">
      <span class="hero-kicker">Personal Site · 学习交流</span>
      <h2><span class="hero-line">欢迎来到</span><span class="hero-line"><span class="hero-highlight">Firefly_Win11RE</span>的个人网站</span></h2>
      <p>本网站仅供学习交流</p>
      <div class="hero-actions">
        <a class="hero-btn hero-btn-primary" href="#posts">浏览文章 <span aria-hidden="true">↓</span></a>
        <router-link class="hero-btn hero-btn-ghost" to="/about">关于我 <span aria-hidden="true">→</span></router-link>
      </div>
    </div>

    <div class="hero-art" aria-hidden="true">
      <div class="hero-terminal">
        <div class="terminal-bar">
          <span></span><span></span><span></span>
          <em>~/Firefly_Win11RE</em>
        </div>
        <pre><code><span class="term-prompt">$</span> whoami
<span class="term-out">Firefly_Win11RE</span>
<span class="term-prompt">$</span> cat ./about.txt
<span class="term-out">一位成分复杂的UP，不定时更新。</span>
<span class="term-prompt">$</span> ls ./posts
<span class="term-out">index.json  review/  welcome/</span>
<span class="term-prompt">$</span> <span class="term-cursor">▊</span></code></pre>
      </div>
    </div>
  </section>
</template>
