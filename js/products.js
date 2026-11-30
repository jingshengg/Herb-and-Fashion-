(() => {
  const products = window.herbProductCatalogue || [];
  const categories = window.herbProductCategories || [];
  const grid = document.querySelector('[data-product-grid]');
  const emptyState = document.querySelector('[data-product-empty]');
  const status = document.querySelector('[data-product-status]');
  const sortSelect = document.querySelector('#product-sort');
  const filters = [...document.querySelectorAll('[data-category-filter]')];
  const viewButtons = [...document.querySelectorAll('[data-product-view]')];
  const search = document.querySelector('[data-product-search]');
  const toolbar = search?.closest('.product-toolbar');
  const searchToggle = search?.querySelector('[data-search-toggle]');
  const searchInput = search?.querySelector('[data-search-input]');
  const sortLabel = document.querySelector('[data-sort-label]');
  const filterSheet = document.querySelector('[data-filter-sheet]');
  const filterSheetPanel = filterSheet?.querySelector('[data-filter-sheet-panel]');
  const filterSheetDragArea = filterSheet?.querySelector('[data-filter-sheet-drag-area]');
  const mobileFilterOpen = document.querySelector('[data-mobile-filter-open]');
  const mobileFilterCount = document.querySelector('[data-mobile-filter-count]');
  const mobileSearchInput = filterSheet?.querySelector('[data-mobile-search-input]');
  const mobileSearchClear = filterSheet?.querySelector('[data-mobile-search-clear]');
  const mobileSortOptions = filterSheet?.querySelector('[data-mobile-sort-options]');
  const mobileCategoryOptions = filterSheet?.querySelector('[data-mobile-category-options]');
  const mobileFilterReset = filterSheet?.querySelector('[data-mobile-filter-reset]');
  const mobileFilterApply = filterSheet?.querySelector('[data-mobile-filter-apply]');
  const sheetTitle = filterSheet?.querySelector('[data-sheet-title]');
  const sheetSearchTitle = filterSheet?.querySelector('[data-sheet-search-title]');
  const sheetSortTitle = filterSheet?.querySelector('[data-sheet-sort-title]');
  const sheetCategoriesTitle = filterSheet?.querySelector('[data-sheet-categories-title]');
  const mobileFilterTriggerLabel = mobileFilterOpen?.querySelector('[data-mobile-filter-trigger-label]');
  if (!grid || !sortSelect || !products.length || !categories.length) return;

  let searchClearTimer = 0;
  let searchToolbarTimer = 0;
  let sheetCloseTimer = 0;
  let dragStartY = 0;
  let dragCurrentY = 0;
  let dragStartTime = 0;
  let dragStarted = false;
  let savedBodyOverflow = '';

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  let currentLanguage = document.documentElement.dataset.language === 'zh' ||
    document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  let activeCategory = null;

  const mobileSortButtons = [];
  const mobileCategoryButtons = [];

  function appendAmpersandLabel(element, text) {
    const parts = String(text).split('&');
    element.replaceChildren(document.createTextNode(parts[0] || ''));
    for (const part of parts.slice(1)) {
      const ampersand = document.createElement('span');
      ampersand.className = 'plain-amp';
      ampersand.textContent = '&';
      element.append(ampersand, document.createTextNode(part));
    }
  }

  if (mobileSortOptions) {
    [...sortSelect.options].forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'product-filter-sheet__chip';
      button.dataset.mobileSort = option.value;
      button.setAttribute('aria-pressed', 'false');
      mobileSortOptions.append(button);
      mobileSortButtons.push(button);
    });
  }

  if (mobileCategoryOptions) {
    categories.forEach((category) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'product-filter-sheet__chip product-filter-sheet__category-chip';
      button.dataset.mobileCategoryFilter = category.id;
      button.setAttribute('aria-pressed', 'false');
      mobileCategoryOptions.append(button);
      mobileCategoryButtons.push(button);
    });
  }
  filters.push(...mobileCategoryButtons);

  const cards = products.map((product, defaultOrder) => {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.productId = product.id;
    card.dataset.categories = product.categories.join(' ');
    card.dataset.defaultOrder = String(defaultOrder);
    card.dataset.price = product.price == null ? '' : String(product.price);

    const link = document.createElement(product.detailEnabled ? 'a' : 'button');
    link.className = `product-card-link${product.detailEnabled ? '' : ' product-card-link--unavailable'}`;
    if (product.detailEnabled) {
      link.href = `product-detail.html?id=${encodeURIComponent(product.id)}`;
    } else {
      link.type = 'button';
      link.disabled = true;
      link.setAttribute('aria-disabled', 'true');
    }

    const media = document.createElement('span');
    media.className = 'product-media';
    const image = document.createElement('img');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.alt = '';
    image.addEventListener('error', () => {
      media.classList.add('product-media--placeholder');
      media.replaceChildren(makeImagePlaceholder());
    }, { once: true });
    media.append(image);

    const numeral = document.createElement('span');
    numeral.className = 'product-cabinet-index';
    numeral.setAttribute('aria-hidden', 'true');
    media.append(numeral);

    const info = document.createElement('span');
    info.className = 'product-card-info';
    const handle = document.createElement('span');
    handle.className = 'product-drawer-handle';
    handle.setAttribute('aria-hidden', 'true');

    const plaque = document.createElement('span');
    plaque.className = 'product-plaque';
    const nameBlock = document.createElement('span');
    nameBlock.className = 'product-name-block';
    const primary = document.createElement('span');
    primary.className = 'product-name-primary';
    const secondary = document.createElement('span');
    secondary.className = 'product-name-secondary';
    plaque.append(primary);
    nameBlock.append(plaque, secondary);

    const price = document.createElement('span');
    price.className = 'product-price';
    info.append(handle, nameBlock, price);
    link.append(media, info);
    card.append(link);
    grid.append(card);
    card._product = product;
    card._elements = { link, media, image, numeral, plaque, primary, secondary, price };
    return card;
  });

  const smallChineseNumerals = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  function chineseNumeral(value) {
    if (value <= 9) return smallChineseNumerals[value - 1] || '拾';
    if (value === 10) return '拾';
    if (value < 20) return `拾${smallChineseNumerals[value % 10 - 1]}`;
    const tens = Math.floor(value / 10);
    const remainder = value % 10;
    return `${smallChineseNumerals[tens - 1] || '拾'}拾${remainder ? smallChineseNumerals[remainder - 1] : ''}`;
  }

  function makeImagePlaceholder() {
    const placeholder = document.createElement('span');
    placeholder.className = 'product-image-placeholder';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-leaf';
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = currentLanguage === 'zh' ? '产品图片即将推出' : 'Product image coming soon';
    placeholder.append(icon, label);
    return placeholder;
  }

  function categoryFromHash() {
    const slug = decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
    return categoryById.has(slug) ? slug : null;
  }

  function updateCategoryButtons() {
    filters.forEach((button) => {
      const categoryId = button.dataset.categoryFilter || button.dataset.mobileCategoryFilter;
      const category = categoryById.get(categoryId);
      const selected = category?.id === activeCategory;
      if (button.dataset.mobileCategoryFilter) {
        appendAmpersandLabel(button, category ? category[currentLanguage] : '');
      } else {
        button.textContent = category ? category[currentLanguage] : '';
      }
      button.classList.toggle('is-active', Boolean(selected));
      button.setAttribute('aria-pressed', String(Boolean(selected)));
      button.setAttribute('aria-label', currentLanguage === 'zh'
        ? `筛选类别：${category?.zh || ''}`
        : `Filter category: ${category?.en || ''}`);
    });
  }

  function updateMobileSortButtons() {
    mobileSortButtons.forEach((button) => {
      const option = [...sortSelect.options].find((item) => item.value === button.dataset.mobileSort);
      const selected = button.dataset.mobileSort === sortSelect.value;
      appendAmpersandLabel(button, option?.textContent || '');
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function updateMobileFilterSummary(visibleCount = null) {
    const activeCount = Number(Boolean(activeCategory)) + Number(Boolean((searchInput?.value || '').trim()));
    if (mobileFilterCount) {
      mobileFilterCount.textContent = String(activeCount);
      mobileFilterCount.hidden = activeCount === 0;
      mobileFilterOpen?.setAttribute('aria-label', currentLanguage === 'zh'
        ? `筛选与排序${activeCount ? `，${activeCount} 项筛选已生效` : ''}`
        : `Filter & Sort${activeCount ? `, ${activeCount} active filters` : ''}`);
    }
    if (mobileFilterTriggerLabel) {
      if (currentLanguage === 'zh') mobileFilterTriggerLabel.textContent = '筛选与排序';
      else appendAmpersandLabel(mobileFilterTriggerLabel, 'Filter & Sort');
    }
    if (mobileSearchInput && mobileSearchInput.value !== (searchInput?.value || '')) {
      mobileSearchInput.value = searchInput?.value || '';
    }
    if (mobileSearchClear) mobileSearchClear.hidden = !(mobileSearchInput?.value || '').length;
    if (mobileFilterApply && visibleCount !== null) {
      mobileFilterApply.textContent = currentLanguage === 'zh'
        ? `查看产品（${visibleCount}）`
        : `Show Results (${visibleCount})`;
    }
    updateMobileSortButtons();
  }

  function updateSheetLanguage() {
    if (sheetTitle) sheetTitle.textContent = currentLanguage === 'zh' ? '筛选与排序' : 'Filter & Sort';
    if (sheetSearchTitle) sheetSearchTitle.textContent = currentLanguage === 'zh' ? '搜索产品' : 'Search products';
    if (sheetSortTitle) sheetSortTitle.textContent = currentLanguage === 'zh' ? '排列方式' : 'Sort By';
    if (sheetCategoriesTitle) sheetCategoriesTitle.textContent = currentLanguage === 'zh' ? '产品分类' : 'Categories';
    if (mobileSearchInput) {
      mobileSearchInput.placeholder = currentLanguage === 'zh' ? '搜索产品名称' : 'Search products';
      mobileSearchInput.setAttribute('aria-label', currentLanguage === 'zh' ? '搜索产品名称' : 'Search product names');
    }
    mobileSearchClear?.setAttribute('aria-label', currentLanguage === 'zh' ? '清除搜索' : 'Clear search');
    mobileFilterReset && (mobileFilterReset.textContent = currentLanguage === 'zh' ? '重置' : 'Reset');
    mobileFilterApply && (mobileFilterApply.textContent = currentLanguage === 'zh' ? '查看产品' : 'Show Results');
    if (mobileCategoryOptions) mobileCategoryOptions.setAttribute('aria-label', currentLanguage === 'zh' ? '按类别筛选产品' : 'Filter products by category');
    if (mobileSortOptions) mobileSortOptions.setAttribute('aria-label', currentLanguage === 'zh' ? '排列产品' : 'Sort products');
    if (filterSheetDragArea) filterSheetDragArea.setAttribute('aria-label', currentLanguage === 'zh' ? '向下拖动以关闭' : 'Drag down to close');
    if (mobileFilterOpen) mobileFilterOpen.setAttribute('aria-label', currentLanguage === 'zh' ? '筛选与排序' : 'Filter & Sort');
  }

  function updateProductNames(card) {
    const { link, image, plaque, primary, secondary } = card._elements;
    const product = card._product;
    const isChinese = currentLanguage === 'zh';
    const isLongEnglishName = !isChinese && product.name.length >= 20;
    primary.textContent = isChinese ? product.chineseName : product.name;
    primary.lang = isChinese ? 'zh-Hans' : 'en';
    primary.classList.toggle('product-name-primary--long', isLongEnglishName);
    plaque.classList.toggle('product-plaque--long', isLongEnglishName);
    secondary.textContent = isChinese ? product.name : product.chineseName;
    secondary.lang = isChinese ? 'en' : 'zh-Hans';
    if (product.detailEnabled) {
      link.setAttribute('aria-label', isChinese
        ? `查看产品：${product.chineseName}（${product.name}）`
        : `View product: ${product.name} (${product.chineseName})`);
    } else {
      link.setAttribute('aria-label', isChinese
        ? `${product.chineseName}（${product.name}），产品详情尚未开放`
        : `${product.name} (${product.chineseName}), product details are not available yet`);
    }
    image.alt = isChinese
      ? `${product.chineseName}（${product.name}）产品包装`
      : `${product.name} product packaging`;
  }

  function updateLanguage(language) {
    currentLanguage = language === 'zh' ? 'zh' : 'en';
    updateCategoryButtons();
    if (sortLabel) sortLabel.textContent = currentLanguage === 'zh' ? '排序方式' : 'Sort by';
    [...sortSelect.options].forEach((option) => {
      option.textContent = option.dataset[currentLanguage] || option.textContent;
    });
    if (searchInput) {
      searchInput.placeholder = currentLanguage === 'zh' ? '搜索产品名称' : 'Search products';
      searchInput.setAttribute('aria-label', currentLanguage === 'zh' ? '搜索产品名称' : 'Search product names');
    }
    if (searchToggle) searchToggle.setAttribute('aria-label', currentLanguage === 'zh' ? '搜索产品' : 'Search products');
    updateSheetLanguage();
    viewButtons.forEach((button) => {
      button.setAttribute('aria-label', currentLanguage === 'zh'
        ? (button.dataset.productView === 'grid' ? '网格视图' : '列表视图')
        : (button.dataset.productView === 'grid' ? 'Grid view' : 'List view'));
    });
    cards.forEach(updateProductNames);
    grid.querySelectorAll('.product-image-placeholder span').forEach((label) => {
      label.textContent = currentLanguage === 'zh' ? '产品图片即将推出' : 'Product image coming soon';
    });
    renderProducts();
  }

  function sortCards() {
    const sortMode = sortSelect.value;
    const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
    const firstWord = (text) => text.trim().split(/\s+/u)[0] || '';
    return [...cards].sort((a, b) => {
      const productA = a._product;
      const productB = b._product;
      const baseOrder = Number(a.dataset.defaultOrder) - Number(b.dataset.defaultOrder);
      if (sortMode === 'name-asc' || sortMode === 'name-desc') {
        const direction = sortMode === 'name-asc' ? 1 : -1;
        return direction * (collator.compare(firstWord(productA.name), firstWord(productB.name)) || collator.compare(productA.name, productB.name)) || baseOrder;
      }
      if (sortMode === 'price-asc' || sortMode === 'price-desc') {
        if (productA.price == null && productB.price == null) return baseOrder;
        if (productA.price == null) return 1;
        if (productB.price == null) return -1;
        const direction = sortMode === 'price-asc' ? 1 : -1;
        return direction * (productA.price - productB.price) || baseOrder;
      }
      return baseOrder;
    });
  }

  function reorderExistingCards(ordered) {
    const current = [...grid.children];
    if (current.length === ordered.length && current.every((node, index) => node === ordered[index])) return;
    const move = typeof grid.moveBefore === 'function'
      ? (node) => grid.moveBefore(node, null)
      : (node) => grid.append(node);
    ordered.forEach(move);
  }

  function announceResult(visibleCount) {
    if (!status) return;
    if (activeCategory) {
      const category = categoryById.get(activeCategory);
      status.textContent = currentLanguage === 'zh'
        ? `${category.zh}：${visibleCount} 款产品。`
        : `${visibleCount} products in ${category.en}.`;
      return;
    }
    const selectedSort = sortSelect.selectedOptions[0]?.textContent || '';
    status.textContent = currentLanguage === 'zh'
      ? `排序：${selectedSort}，${visibleCount} 款产品。`
      : `Sorted by ${selectedSort}, ${visibleCount} products.`;
  }

  function renderProducts(announce = false) {
    updateCategoryButtons();
    const query = (searchInput?.value || '').trim().toLocaleLowerCase();
    const ordered = sortCards();
    let visibleIndex = 0;
    ordered.forEach((card) => {
      const product = card._product;
      const belongsToCategory = !activeCategory || product.categories.includes(activeCategory);
      const matchesSearch = !query || `${product.name} ${product.chineseName}`.toLocaleLowerCase().includes(query);
      const visible = belongsToCategory && matchesSearch;
      card.hidden = !visible;
      if (visible) {
        visibleIndex += 1;
        const { image, numeral, price } = card._elements;
        const categoryImage = activeCategory && product.imagesByCategory[activeCategory];
        const imagePath = categoryImage || product.image;
        if (image.dataset.currentPath !== imagePath) {
          image.dataset.currentPath = imagePath;
          image.src = encodeURI(imagePath);
          card._elements.media.classList.remove('product-media--placeholder');
        }
        numeral.textContent = chineseNumeral(visibleIndex);
        price.textContent = product.price == null
          ? (product.detailEnabled ? (currentLanguage === 'zh' ? '价格未列明' : 'Price not listed') : '')
          : `RM ${product.price}`;
        price.hidden = !product.detailEnabled && product.price == null;
      }
    });
    reorderExistingCards(ordered);
    const visibleCount = ordered.filter((card) => !card.hidden).length;
    updateMobileFilterSummary(visibleCount);
    if (emptyState) {
      emptyState.hidden = visibleCount !== 0;
      emptyState.textContent = currentLanguage === 'zh' ? '没有符合条件的产品。' : 'No products match this selection.';
    }
    if (announce) announceResult(visibleCount);
    grid.setAttribute('aria-busy', 'false');
  }

  function setCategory(category, updateUrl = true) {
    activeCategory = activeCategory === category ? null : category;
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.hash = activeCategory || '';
      window.history.replaceState(null, '', url);
    }
    renderProducts(true);
  }

  function lockPageScroll() {
    savedBodyOverflow = document.body.style.overflow;
    document.documentElement.classList.add('product-filter-sheet-lock');
    document.body.style.overflow = 'hidden';
  }

  function unlockPageScroll() {
    document.documentElement.classList.remove('product-filter-sheet-lock');
    document.body.style.overflow = savedBodyOverflow;
  }

  function openFilterSheet() {
    if (!filterSheet || filterSheet.open) return;
    window.clearTimeout(sheetCloseTimer);
    updateSheetLanguage();
    updateMobileFilterSummary();
    lockPageScroll();
    filterSheet.classList.remove('is-closing', 'is-visible');
    filterSheet.showModal();
    requestAnimationFrame(() => filterSheet.classList.add('is-visible'));
  }

  function closeFilterSheet(restoreFocus = true) {
    if (!filterSheet?.open || filterSheet.classList.contains('is-closing')) return;
    window.clearTimeout(sheetCloseTimer);
    filterSheetPanel?.style.removeProperty('transition');
    filterSheetPanel?.style.removeProperty('transform');
    filterSheet.classList.remove('is-visible');
    filterSheet.classList.add('is-closing');
    const closeDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380;
    sheetCloseTimer = window.setTimeout(() => {
      if (filterSheet.open) filterSheet.close();
      filterSheet.classList.remove('is-closing', 'is-visible');
      unlockPageScroll();
      if (restoreFocus) mobileFilterOpen?.focus({ preventScroll: true });
    }, closeDelay);
  }

  function beginSheetDrag(clientY) {
    if (!filterSheet?.open || !filterSheetPanel) return;
    dragStarted = true;
    dragStartY = clientY;
    dragCurrentY = clientY;
    dragStartTime = performance.now();
    filterSheetPanel.style.transition = 'none';
  }

  function moveSheetDrag(clientY, event) {
    if (!dragStarted || !filterSheetPanel) return;
    dragCurrentY = clientY;
    const distance = Math.max(0, dragCurrentY - dragStartY);
    filterSheetPanel.style.transform = `translate3d(0, ${distance}px, 0)`;
    if (distance > 0 && event?.cancelable) event.preventDefault();
  }

  function endSheetDrag(clientY) {
    if (!dragStarted || !filterSheetPanel) return;
    dragCurrentY = clientY;
    const distance = Math.max(0, dragCurrentY - dragStartY);
    const elapsed = Math.max(1, performance.now() - dragStartTime);
    const velocity = distance / elapsed;
    dragStarted = false;
    if (distance > 80 || (distance > 35 && velocity > .55)) {
      closeFilterSheet();
      return;
    }
    filterSheetPanel.style.transition = '';
    filterSheetPanel.style.removeProperty('transform');
    window.setTimeout(() => filterSheetPanel.style.removeProperty('transition'), 380);
  }

  if (filterSheetDragArea) {
    filterSheetDragArea.addEventListener('touchstart', (event) => {
      if (event.touches.length === 1) beginSheetDrag(event.touches[0].clientY);
    }, { passive: true });
    filterSheetDragArea.addEventListener('touchmove', (event) => {
      if (event.touches.length === 1) moveSheetDrag(event.touches[0].clientY, event);
    }, { passive: false });
    filterSheetDragArea.addEventListener('touchend', (event) => {
      endSheetDrag(event.changedTouches[0]?.clientY ?? dragCurrentY);
    }, { passive: true });
    filterSheetDragArea.addEventListener('touchcancel', () => endSheetDrag(dragCurrentY), { passive: true });

    filterSheetDragArea.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      beginSheetDrag(event.clientY);
      filterSheetDragArea.setPointerCapture?.(event.pointerId);
    });
    filterSheetDragArea.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') moveSheetDrag(event.clientY, event);
    });
    filterSheetDragArea.addEventListener('pointerup', (event) => {
      if (event.pointerType !== 'touch') endSheetDrag(event.clientY);
    });
    filterSheetDragArea.addEventListener('pointercancel', (event) => {
      if (event.pointerType !== 'touch') endSheetDrag(event.clientY);
    });
  }

  filterSheet?.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeFilterSheet();
  });
  filterSheet?.addEventListener('click', (event) => {
    if (event.target === filterSheet) closeFilterSheet();
  });
  filterSheet?.addEventListener('close', () => {
    window.clearTimeout(sheetCloseTimer);
    filterSheet.classList.remove('is-closing', 'is-visible');
    unlockPageScroll();
  });

  function setSearchOpen(isOpen, restoreToggleFocus = false) {
    if (!search || !searchInput || !searchToggle) return;
    window.clearTimeout(searchClearTimer);
    if (isOpen) {
      window.clearTimeout(searchToolbarTimer);
      search.classList.add('is-open');
      toolbar?.classList.add('product-toolbar--search-open');
      searchToggle.setAttribute('aria-expanded', 'true');
      searchInput.tabIndex = 0;
      searchInput.focus({ preventScroll: true });
      return;
    }

    search.classList.remove('is-open');
    searchToggle.setAttribute('aria-expanded', 'false');
    searchInput.tabIndex = -1;
    if (document.activeElement === searchInput) searchInput.blur();
    if (restoreToggleFocus) searchToggle.focus({ preventScroll: true });
    window.clearTimeout(searchToolbarTimer);
    searchToolbarTimer = window.setTimeout(() => {
      toolbar?.classList.remove('product-toolbar--search-open');
    }, 350);
  }

  filters.forEach((button) => button.addEventListener('click', () => {
    setCategory(button.dataset.categoryFilter || button.dataset.mobileCategoryFilter);
  }));
  mobileSortButtons.forEach((button) => button.addEventListener('click', () => {
    sortSelect.value = button.dataset.mobileSort;
    renderProducts(true);
  }));
  sortSelect.addEventListener('change', () => renderProducts(true));
  searchInput?.addEventListener('input', () => {
    if (searchInput.value.length === 0 && search?.classList.contains('is-open')) {
      window.clearTimeout(searchClearTimer);
      searchClearTimer = window.setTimeout(() => {
        if (searchInput.value.length === 0) setSearchOpen(false, true);
      }, 150);
    } else {
      window.clearTimeout(searchClearTimer);
    }
    renderProducts();
  });
  searchInput?.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (searchInput.value.length === 0 && search?.classList.contains('is-open') && !search.contains(document.activeElement)) {
        setSearchOpen(false);
      }
    }, 0);
  });
  searchToggle?.addEventListener('click', () => {
    setSearchOpen(!search?.classList.contains('is-open'), true);
  });
  mobileFilterOpen?.addEventListener('click', openFilterSheet);
  mobileSearchInput?.addEventListener('input', () => {
    if (searchInput) searchInput.value = mobileSearchInput.value;
    if (mobileSearchClear) mobileSearchClear.hidden = !mobileSearchInput.value.length;
    renderProducts();
  });
  mobileSearchClear?.addEventListener('click', () => {
    if (mobileSearchInput) mobileSearchInput.value = '';
    if (searchInput) searchInput.value = '';
    mobileSearchClear.hidden = true;
    mobileSearchInput?.focus({ preventScroll: true });
    renderProducts();
  });
  mobileFilterReset?.addEventListener('click', () => {
    activeCategory = null;
    sortSelect.value = 'default';
    if (searchInput) searchInput.value = '';
    if (mobileSearchInput) mobileSearchInput.value = '';
    const url = new URL(window.location.href);
    url.hash = '';
    window.history.replaceState(null, '', url);
    renderProducts(true);
  });
  mobileFilterApply?.addEventListener('click', () => closeFilterSheet());
  viewButtons.forEach((button) => button.addEventListener('click', () => {
    const view = button.dataset.productView;
    grid.classList.toggle('is-list-view', view === 'list');
    viewButtons.forEach((item) => {
      const selected = item === button;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
  }));
  window.addEventListener('hashchange', () => {
    activeCategory = categoryFromHash();
    renderProducts();
  });
  window.addEventListener('herb-language-change', (event) => updateLanguage(event.detail?.language));

  activeCategory = categoryFromHash();
  cards.forEach(updateProductNames);
  renderProducts();
})();
