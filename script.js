
'use strict';

// 更新頁尾年份
const year = document.getElementById('year');

if (year) {
  year.textContent = new Date().getFullYear();
}

// 手機導覽選單
const menuButton = document.querySelector('.menu-toggle');
const navLinks = document.getElementById('nav-links');

if (menuButton && navLinks) {
  const closeMenu = () => {
    navLinks.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', '開啟導覽選單');
  };

  menuButton.addEventListener('click', () => {
    const willOpen = !navLinks.classList.contains('open');

    navLinks.classList.toggle('open', willOpen);
    menuButton.setAttribute('aria-expanded', String(willOpen));
    menuButton.setAttribute(
      'aria-label',
      willOpen ? '關閉導覽選單' : '開啟導覽選單'
    );
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeMenu();
    }
  });
}

// 捲動進場動畫
const reveals = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.08
  });

  reveals.forEach(element => observer.observe(element));
} else {
  reveals.forEach(element => {
    element.classList.add('is-visible');
  });
}

/*
 * GitHub 儲存庫設定
 *
 * 一般 GitHub Pages 網址會自動辨識。
 * 若使用自訂網域，可在 owner、repo 填入資料。
 */
const GITHUB_CONFIG = {
  owner: '',
  repo: ''
};

// 取得 GitHub 帳號與儲存庫
function getRepository() {
  if (GITHUB_CONFIG.owner && GITHUB_CONFIG.repo) {
    return GITHUB_CONFIG;
  }

  const host = window.location.hostname.toLowerCase();

  if (!host.endsWith('.github.io')) {
    return null;
  }

  const owner = host.slice(0, -'.github.io'.length);

  if (!owner) {
    return null;
  }

  const segments = window.location.pathname
    .split('/')
    .filter(Boolean);

  const first = segments[0] &&
    !/\.html?$/i.test(segments[0])
    ? segments[0]
    : '';

  const repo = first
    ? decodeURIComponent(first)
    : `${owner}.github.io`;

  return {
    owner,
    repo
  };
}

// 取得 GitHub Pages 網站根目錄
function publishedBase() {
  const host = window.location.hostname.toLowerCase();

  if (host.endsWith('.github.io')) {
    const segments = window.location.pathname
      .split('/')
      .filter(Boolean);

    const repoName = segments[0] &&
      !/\.html?$/i.test(segments[0])
      ? segments[0]
      : '';

    return window.location.origin +
      (repoName
        ? '/' + encodeURIComponent(
            decodeURIComponent(repoName)
          ) + '/'
        : '/');
  }

  return window.location.origin + '/';
}

// 從 GitHub API 取得資料夾中的檔案
async function listFiles(folder) {
  const repo = getRepository();

  if (!repo) {
    throw new Error(
      '無法辨識 GitHub 儲存庫，請確認 Pages 網址。'
    );
  }

  const endpoint =
    `https://api.github.com/repos/` +
    `${encodeURIComponent(repo.owner)}/` +
    `${encodeURIComponent(repo.repo)}/contents/` +
    `${encodeURIComponent(folder)}`;

  const response = await fetch(endpoint, {
    headers: {
      Accept: 'application/vnd.github+json'
    }
  });

  // 資料夾尚未建立
  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error(
      `GitHub API 暫時無法讀取（${response.status}）`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter(entry => entry.type === 'file');
}

/*
 * 個人照片自動載入
 *
 * 優先尋找 profile、portrait、avatar 開頭的照片。
 * 如果沒有，使用 images 資料夾內排序第一張照片。
 */
async function initAutoPortrait() {
  const image = document.querySelector('.profile-photo');
  const placeholder = document.querySelector('.photo-placeholder');

  if (!image || !placeholder) {
    return;
  }

  image.addEventListener('load', () => {
    if (image.naturalWidth) {
      image.hidden = false;
      placeholder.hidden = true;
    }
  });

  image.addEventListener('error', () => {
    image.hidden = true;
    placeholder.hidden = false;
  });

  try {
    const files = (await listFiles('images'))
      .filter(file => /\.(png|jpe?g|webp|gif|avif)$/i.test(
        file.name
      ));

    files.sort((a, b) => {
      const aFirst =
        /^(profile|portrait|avatar)([-_.]|$)/i.test(a.name)
        ? 0
        : 1;

      const bFirst =
        /^(profile|portrait|avatar)([-_.]|$)/i.test(b.name)
        ? 0
        : 1;

      return aFirst - bFirst ||
        a.name.localeCompare(b.name, 'zh-Hant');
    });

    if (files.length) {
      image.src =
        publishedBase() +
        'images/' +
        encodeURIComponent(files[0].name);
    }
  } catch (error) {
    // API 讀取失敗時，嘗試原本固定的照片檔名
    image.src = publishedBase() + 'images/profile.jpg';
  }
}

// 將檔案名稱轉換成可閱讀的文字
function cleanTitle(fileName) {
  return fileName
    .replace(/\.html?$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// 讀取每份 HTML 的標題與介紹
async function readProjectInfo(file, base) {
  const url =
    base +
    'projects/' +
    encodeURIComponent(file.name);

  let title = cleanTitle(file.name);

  let description =
    '點擊閱讀完整的 AI 共學紀錄與學習成果。';

  try {
    const response = await fetch(url);

    if (response.ok) {
      const content = await response.text();

      const doc = new DOMParser().parseFromString(
        content,
        'text/html'
      );

      const pageTitle = doc
        .querySelector('title')
        ?.textContent?.trim();

      const pageDescription = doc
        .querySelector('meta[name="description"]')
        ?.getAttribute('content')?.trim();

      if (pageTitle) {
        title = pageTitle;
      }

      if (pageDescription) {
        description = pageDescription;
      }
    }
  } catch (error) {
    console.warn(
      '無法讀取作品介紹：',
      file.name,
      error
    );
  }

  return {
    title,
    description,
    url
  };
}

// 自動建立學習成果卡片
function addProjectCard(container, info, index) {
  const link = document.createElement('a');

  link.className = 'project-card project-link-card';
  link.href = info.url;

  link.setAttribute(
    'aria-label',
    `閱讀${info.title}`
  );

  // 卡片上方的裝飾區
  const art = document.createElement('div');
  art.className = 'project-art';
  art.setAttribute('aria-hidden', 'true');

  const number = document.createElement('span');
  number.textContent = String(index + 1).padStart(2, '0');

  const symbol = document.createElement('span');
  symbol.className = 'project-art-shape';
  symbol.textContent = '✳';

  art.append(number, symbol);

  // 卡片文字內容
  const body = document.createElement('div');
  body.className = 'project-body';

  const tag = document.createElement('span');
  tag.className = 'project-tag';
  tag.textContent = 'AI 共學紀錄';

  const heading = document.createElement('h3');
  heading.textContent = info.title;

  const description = document.createElement('p');
  description.textContent = info.description;

  const open = document.createElement('span');
  open.className = 'project-open';
  open.textContent = '查看完整學習紀錄 ↗';

  body.append(tag, heading, description, open);
  link.append(art, body);

  container.append(link);
}

// 自動載入 projects 資料夾中的所有 HTML
async function initAutoProjects() {
  const grid = document.getElementById('project-grid');

  if (!grid) {
    return;
  }

  const note = document.getElementById('portfolio-note');
  const status = document.getElementById('portfolio-status');

  try {
    const files = (await listFiles('projects'))
      .filter(file =>
        /\.html?$/i.test(file.name) &&
        !/^index\.html?$/i.test(file.name)
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, 'zh-Hant')
      );

    grid.replaceChildren();

    // 沒有上傳任何 HTML
    if (!files.length) {
      status.textContent =
        '目前尚無學習成果。' +
        '將 HTML 檔案上傳至 projects 資料夾後，' +
        '就會自動顯示在此。';

      grid.append(status);

      if (note) {
        note.textContent =
          '新增作品不必修改首頁；只需上傳 HTML 檔案。';
      }

      return;
    }

    // 分批讀取作品資訊
    for (let i = 0; i < files.length; i += 5) {
      const batch = files.slice(i, i + 5);

      const infos = await Promise.all(
        batch.map(file =>
          readProjectInfo(file, publishedBase())
        )
      );

      infos.forEach((info, index) => {
        addProjectCard(grid, info, i + index);
      });
    }

    if (note) {
      note.textContent =
        `目前展示 ${files.length} 份學習成果。` +
        '新增或重新命名 projects 資料夾內的 HTML 檔案，' +
        '網站將自動更新。';
    }
  } catch (error) {
    grid.replaceChildren();

    status.textContent =
      `作品清單讀取失敗：${error.message}。` +
      '請確認儲存庫為公開、GitHub Pages 已部署，' +
      '以及網路連線正常。';

    grid.append(status);
  } finally {
    grid.setAttribute('aria-busy', 'false');
  }
}

// 執行照片與作品載入
initAutoPortrait();
initAutoProjects();

