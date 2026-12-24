/* News page: shows the stories published from the staff portal.
   If the portal cannot be reached, the content already in news.html stays. */
(function () {
  'use strict';

  var list = document.getElementById('news-list');
  var view = document.getElementById('news-story');
  if (!list || !view || !window.fetch) return;

  var wanted = new URLSearchParams(window.location.search).get('story');

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function picture(src, alt, width, height) {
    var img = el('img', 'img-fallback-outdoor');
    img.src = src;
    img.alt = alt || '';
    if (width) { img.width = width; img.height = height; }
    img.loading = 'lazy';
    return img;
  }

  function teaser(story, featured) {
    var box = el('div', featured ? 'featured-post' : 'news-card');
    box.setAttribute('data-category', story.category);
    var photo = story.photos[0];
    if (photo) box.appendChild(picture(photo.card, photo.alt, 800, 500));
    var body = el('div', featured ? 'featured-post-body' : 'news-card-body');
    body.appendChild(el('span', 'tag-badge', story.category_name));
    body.appendChild(el(featured ? 'h2' : 'h3', '', story.title));
    body.appendChild(el('p', '', story.summary));
    body.appendChild(el('div', 'news-date', story.date));
    var more = el('a', 'news-link', 'Read More →');
    more.href = 'news?story=' + encodeURIComponent(story.slug);
    more.setAttribute('aria-label', 'Read more: ' + story.title);
    body.appendChild(more);
    box.appendChild(body);
    return box;
  }

  function showList(stories) {
    var container = list.querySelector('.container');
    var note = container.querySelector('.checklist-note');
    container.querySelectorAll('.featured-post, .grid-3').forEach(function (old) { old.remove(); });

    var lead = stories.filter(function (s) { return s.featured; })[0];
    if (lead) container.insertBefore(teaser(lead, true), note);

    var grid = el('div', 'grid-3');
    stories.forEach(function (s) { if (s !== lead) grid.appendChild(teaser(s, false)); });
    container.insertBefore(grid, note);

    var empty = document.getElementById('news-empty');
    container.insertBefore(empty, note);
    function check() {
      var tab = container.querySelector('.filter-tab.active');
      var category = tab ? tab.getAttribute('data-filter') : 'all';
      empty.hidden = stories.some(function (s) { return category === 'all' || s.category === category; });
    }
    container.querySelectorAll('.filter-tab').forEach(function (tab) {
      tab.addEventListener('click', function () { setTimeout(check, 0); });
    });
    check();
  }

  function showStory(story) {
    var article = view.querySelector('.story');
    article.appendChild(el('span', 'tag-badge', story.category_name));
    article.appendChild(el('h1', '', story.title));
    article.appendChild(el('div', 'news-date', story.date));

    function figure(photo) {
      var f = el('figure');
      f.appendChild(picture(photo.full, photo.alt));
      f.appendChild(el('figcaption', '', photo.alt));
      return f;
    }
    if (story.photos[0]) article.appendChild(figure(story.photos[0]));
    story.body.split(/\n\s*\n/).forEach(function (text) {
      if (text.trim()) article.appendChild(el('p', '', text.trim()));
    });
    if (story.photos.length > 1) {
      var more = el('div', 'story-photos');
      story.photos.slice(1).forEach(function (photo) { more.appendChild(figure(photo)); });
      article.appendChild(more);
    }

    document.title = story.title + ' | Young Masters Academy';
    document.querySelector('.hero').hidden = true;
    list.hidden = true;
    view.hidden = false;
  }

  fetch(list.getAttribute('data-feed'))
    .then(function (response) {
      if (!response.ok) throw new Error('feed ' + response.status);
      return response.json();
    })
    .then(function (data) {
      if (!data || !Array.isArray(data.stories)) return;
      var story = data.stories.filter(function (s) { return s.slug === wanted; })[0];
      if (story) showStory(story); else showList(data.stories);
    })
    .catch(function () { /* keep the content already on the page */ });
})();
