import { Blocks } from './blocks.js';

const isTouchDevice = () => {
  return 'ontouchstart' in window
  || navigator.maxTouchPoints > 0
  || navigator.msMaxTouchPoints > 0;
}

const initBlocksAnimation = () => {
	const wrapperElements = document.querySelectorAll('[data-db-role="wrapper"]');

	wrapperElements.forEach((wrapperElement) => {
		const canvasElement = wrapperElement.querySelector('[data-db-role="canvas"]');
		const obstacleElements = [...wrapperElement.querySelectorAll('[data-db-role="obstacle"]')];
		const blockElements = [...wrapperElement.querySelectorAll('[data-db-role="block"]')];
		let blocksData = [];
		let inlineSizeLast;
		let resizeTimeout;
		let isInitialResize = true;

		if (isTouchDevice()) wrapperElement.style.pointerEvents = "none";

		const createBlocks = () => {
			const blocks = new Blocks({
				canvas: canvasElement,
				wrapper: wrapperElement,
				blocksData: blocksData,
				obstacles: obstacleElements,
				pixelRatio: window.devicePixelRatio,
				occupancy: Number(wrapperElement.dataset.dbOccupancy),
				sizes: {
					width: wrapperElement.clientWidth,
					height: wrapperElement.clientHeight,
				},
			});
			blocks.init();

			const intersectionObserver = new IntersectionObserver(
				(entries) => {
					entries.forEach((entry) => {
						if (entry.isIntersecting) {
							blocks.runAnimation();
						} else {
							blocks.stopAnimation();
						}
					});
				},
				{ threshold: 0 }
			);

			const resizeObserver = new ResizeObserver((entries) => {
				entries.forEach((entry) => {
					if (isInitialResize) {
						isInitialResize = false;
						return;
					}

					clearTimeout(resizeTimeout);
					const { inlineSize, blockSize } = entry.borderBoxSize[0];

					if (inlineSize !== inlineSizeLast) {
						resizeTimeout = setTimeout(() => {							
							blocks.onResize({
								pixelRatio: window.devicePixelRatio,
								sizes: {
									width: inlineSize,
									height: blockSize,
								},
							});
						}, 1000);

						inlineSizeLast = inlineSize;
					}
				});
			});

			resizeObserver.observe(wrapperElement);
			intersectionObserver.observe(wrapperElement);
		};

		
		const captureImages = async () => {
			const images = [];

			for (const blockElement of blockElements) {
				const canvas = await html2canvas(
					blockElement,
					{
						backgroundColor: null,
						useCORS: true,
					}
				);
				const dataURL = canvas.toDataURL("image/png");
				const image = new Image();
				image.src = dataURL;

				await new Promise(resolve => {
					image.onload = resolve;
				});
				images.push(image);
			}

			return images;
		}

		captureImages().then(images => {
			blocksData = images.map((image, index) => {
				return {
					src: image.src,
					naturalHeight: image.naturalHeight / 2,
					naturalWidth: image.naturalWidth / 2,
					chamfer: Math.min(
						parseFloat(getComputedStyle(blockElements[index]).borderRadius) / 2,
						image.naturalHeight / 4,
						image.naturalWidth / 4
					),
				}
			});

			createBlocks();
		});
	});
};

initBlocksAnimation();