const {
  Engine,
  Render,
  Runner,
  Bodies,
  Body,
  Composite,
  Mouse,
  MouseConstraint
} = Matter;

export class Blocks {
	constructor(options) {
		this.canvas = options.canvas;
		this.wrapper = options.wrapper;
		this.blocksData = options.blocksData;
		this.obstacles = options.obstacles;
		this.occupancy = options.occupancy || 50;
		this.pixelRatio = Math.min(2, options.pixelRatio);
		this.sizes = {
			width: options.sizes.width,
			height: options.sizes.height,
		};

		this.isFirst = true;
		this.bodies = [];
		this.avgBlockSize = 0;
	}

	init = () => {
		this.createEngine();
		this.createRender();
		this.createRunner();
		this.createMouse();
		this.setSizes();
		this.setAvgBlockSize();

		return this;
	};

	createEngine = () => {
		this.engine = Engine.create();
	};

	createRunner = () => {
		this.runner = Runner.create();
	};

	createRender = () => {
		this.render = Render.create({
			canvas: this.canvas,
			engine: this.engine,
			options: {
				hasBounds: true,
				wireframes: false,
				background: 'transparent',
				width: this.sizes.width,
				height: this.sizes.height,
				pixelRatio: this.pixelRatio,
			},
		});
	};

	createMouse = () => {
		this.mouse = Mouse.create(this.render.canvas);
		this.mouse.pixelRatio = this.pixelRatio;
		
		this.mouse.element.removeEventListener('wheel', this.mouse.mousewheel);
		this.mouse.element.removeEventListener('mousewheel', this.mouse.mousewheel);
		this.mouse.element.removeEventListener('DOMMouseScroll', this.mouse.mousewheel);

		const mouseConstraint = MouseConstraint.create(this.engine, {
			mouse: this.mouse,
			constraint: {
				stiffness: 0.2,
				render: {
					visible: false,
				},
			},
		});

		Composite.add(this.engine.world, mouseConstraint);
		this.render.mouse = this.mouse;
	};

	runAnimation = () => {
		Render.run(this.render);
		Runner.run(this.runner, this.engine);

		if (this.isFirst) {
			this.createBodies();
			this.isFirst = false;
		}
	};

	stopAnimation = () => {
		Render.stop(this.render);
		Runner.stop(this.runner);
	};

	createBodies = () => {
		const wallsThickness = 100;
		const wallsOptions = {
			isStatic: true,
			render: {
				visible: false,
			},
		};

		const wallRight = Bodies.rectangle(
			this.sizes.width + wallsThickness / 2,
			0,
			wallsThickness,
			this.sizes.height * 2,
			wallsOptions
		);
    const wallLeft = Bodies.rectangle(
      -wallsThickness / 2,
      0,
      wallsThickness,
      this.sizes.height * 2,
      wallsOptions
    );
		const wallBottom = Bodies.rectangle(
			this.sizes.width / 2,
			this.sizes.height + wallsThickness / 2,
			this.sizes.width,
			wallsThickness,
			wallsOptions
		);
		const wallTop = Bodies.rectangle(
			this.sizes.width / 2,
			-this.sizes.height - wallsThickness / 2,
			this.sizes.width,
			wallsThickness,
			wallsOptions
		);

		let obstaclesArea = 0; 
		
		for (let index = 0; index < this.obstacles.length; index += 1) {
			const obstacle = this.obstacles[index];
			
			const obstacleRect = obstacle.getBoundingClientRect();
			const obstacleStyle = getComputedStyle(obstacle);
			obstaclesArea += obstacleRect.width * obstacleRect.height;

			const obstacleBody = Bodies.rectangle(
				obstacleRect.left + obstacleRect.width / 2,
				obstacleRect.top + obstacleRect.height / 2,
				obstacleRect.width,
				obstacleRect.height,
				{
					isStatic: true,
					render: {
						visible: false,
					},
					chamfer: { radius: parseFloat(obstacleStyle.borderRadius) },
				},
			);

			this.bodies.push(obstacleBody);
		}

		const freeArea = this.sizes.width * this.sizes.height - obstaclesArea;
		const blocksCount = freeArea / this.avgBlockSize * (this.occupancy / 100);

		for (let index = 0; index < blocksCount; index += 1) {
			const blockData = this.blocksData[index % this.blocksData.length];
			const naturalWidth = blockData.naturalWidth / this.pixelRatio;
			const naturalHeight = blockData.naturalHeight / this.pixelRatio;
			
			const block = Bodies.rectangle(
				naturalWidth / 2 + (this.sizes.width - naturalWidth) * Math.random(),
				naturalHeight / 2 + (this.sizes.height - naturalHeight) * Math.random() - this.sizes.height,
				naturalWidth,
				naturalHeight,
				{
					friction: 1,
					frictionStatic: 1,
					render: {
						sprite: {
							texture: blockData.src,
							xScale: 0.5 / this.pixelRatio,
							yScale: 0.5 / this.pixelRatio,
						},
					},
					chamfer: { radius: blockData.chamfer / this.pixelRatio },
				}
			);

			Body.setAngle(block, Math.random() - 0.5);
			this.bodies.push(block);
		}

		this.bodies.push(wallRight, wallBottom, wallLeft, wallTop);
		Composite.add(this.engine.world, this.bodies);
	};

	setAvgBlockSize = () => {
		let sumBlockSize = 0;
		
		const pageZoom = window.innerWidth / document.documentElement.clientWidth;

		for (let index = 0; index < this.blocksData.length; index += 1) {
			const blockData = this.blocksData[index];
			const scaledWidth = (blockData.naturalWidth / this.pixelRatio) * pageZoom;
			const scaledHeight = (blockData.naturalHeight / this.pixelRatio) * pageZoom;
			sumBlockSize += scaledWidth * scaledHeight;
		}

		this.avgBlockSize = sumBlockSize / this.blocksData.length;
	};

	removeBodies = () => {
		this.bodies.forEach((body) => {
			Composite.remove(this.engine.world, body);
		});

		this.bodies = [];
	};

	setSizes = (options = this) => {
		this.sizes.width = options.sizes.width;
		this.sizes.height = options.sizes.height;
		this.pixelRatio = Math.min(2, options.pixelRatio);

		this.render.bounds.max.x = this.sizes.width;
		this.render.bounds.max.y = this.sizes.height;
		this.render.options.width = this.sizes.width;
		this.render.options.height = this.sizes.height;
		this.render.canvas.width = this.sizes.width;
		this.render.canvas.height = this.sizes.height;

		this.mouse.pixelRatio = this.pixelRatio;
		Render.setPixelRatio(this.render, this.pixelRatio);
	};

	onResize = (options) => {
		this.setSizes(options);
		this.removeBodies();
		this.createBodies();
	};
}