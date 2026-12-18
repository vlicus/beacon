type Province = { label: string; aliases: readonly string[] }

/**
 * Spain's 50 provinces plus Ceuta and Melilla, in the order of their Spanish name. The id goes in the URL
 * (`?province=a-coruna`), so it never changes once published.
 *
 * `aliases` are the names a job board may write for a place in the province: the province and its capital in
 * Spanish, English and the co-official language, the region when it holds only this province, and towns with
 * tech offices. They are written normalized (lowercase, no accents, punctuation as a space), the form the place
 * rules in scraper/ats/rules.ts compare them in. Region names that span several provinces live there instead.
 */
export const PROVINCES = {
	'a-coruna': {
		label: 'A Coruña',
		aliases: ['a coruna', 'la coruna', 'coruna', 'corunna', 'santiago de compostela', 'compostela', 'ferrol', 'oleiros', 'arteixo', 'culleredo']
	},
	alava: { label: 'Álava', aliases: ['alava', 'araba', 'vitoria', 'gasteiz', 'vitoria gasteiz', 'llodio', 'laudio', 'amurrio'] },
	albacete: { label: 'Albacete', aliases: ['albacete', 'hellin'] },
	alicante: {
		label: 'Alicante',
		aliases: [
			'alicante',
			'alacant',
			'elche',
			'elx',
			'benidorm',
			'torrevieja',
			'alcoy',
			'alcoi',
			'orihuela',
			'san vicente del raspeig',
			'sant vicent del raspeig'
		]
	},
	almeria: { label: 'Almería', aliases: ['almeria', 'roquetas de mar', 'el ejido'] },
	asturias: { label: 'Asturias', aliases: ['asturias', 'principado de asturias', 'oviedo', 'gijon', 'xixon', 'aviles', 'langreo', 'mieres', 'siero'] },
	avila: { label: 'Ávila', aliases: ['avila'] },
	badajoz: { label: 'Badajoz', aliases: ['badajoz', 'merida', 'don benito', 'almendralejo'] },
	barcelona: {
		label: 'Barcelona',
		aliases: [
			'barcelona',
			'bcn',
			'sant cugat',
			'sant cugat del valles',
			'l hospitalet',
			'l hospitalet de llobregat',
			'hospitalet de llobregat',
			'terrassa',
			'sabadell',
			'badalona',
			'mataro',
			'granollers',
			'cornella',
			'cornella de llobregat',
			'el prat de llobregat',
			'sant joan despi',
			'castelldefels',
			'viladecans',
			'sant boi de llobregat',
			'rubi',
			'cerdanyola',
			'cerdanyola del valles',
			'esplugues de llobregat',
			'manresa',
			'vic',
			'igualada',
			'vilanova i la geltru',
			'sitges',
			'martorell',
			'barbera del valles',
			'sant adria de besos',
			'santa coloma de gramenet',
			'mollet del valles'
		]
	},
	bizkaia: {
		label: 'Bizkaia',
		aliases: [
			'bizkaia',
			'vizcaya',
			'biscay',
			'bilbao',
			'bilbo',
			'barakaldo',
			'getxo',
			'leioa',
			'derio',
			'zamudio',
			'basauri',
			'portugalete',
			'sestao',
			'erandio',
			'galdakao'
		]
	},
	burgos: { label: 'Burgos', aliases: ['burgos', 'miranda de ebro', 'aranda de duero'] },
	caceres: { label: 'Cáceres', aliases: ['caceres', 'plasencia'] },
	cadiz: {
		label: 'Cádiz',
		aliases: [
			'cadiz',
			'jerez',
			'jerez de la frontera',
			'algeciras',
			'el puerto de santa maria',
			'chiclana',
			'chiclana de la frontera',
			'la linea de la concepcion',
			'sanlucar de barrameda',
			'puerto real'
		]
	},
	cantabria: { label: 'Cantabria', aliases: ['cantabria', 'santander', 'torrelavega'] },
	castellon: {
		label: 'Castellón',
		aliases: ['castellon', 'castello', 'castellon de la plana', 'castello de la plana', 'vila real', 'villarreal', 'vinaros']
	},
	ceuta: { label: 'Ceuta', aliases: ['ceuta'] },
	'ciudad-real': { label: 'Ciudad Real', aliases: ['ciudad real', 'puertollano'] },
	cordoba: { label: 'Córdoba', aliases: ['cordoba', 'lucena'] },
	cuenca: { label: 'Cuenca', aliases: ['cuenca'] },
	gipuzkoa: {
		label: 'Gipuzkoa',
		aliases: [
			'gipuzkoa',
			'guipuzcoa',
			'donostia',
			'san sebastian',
			'irun',
			'eibar',
			'errenteria',
			'zarautz',
			'arrasate',
			'mondragon',
			'hernani',
			'beasain',
			'lasarte'
		]
	},
	girona: { label: 'Girona', aliases: ['girona', 'gerona', 'figueres', 'blanes', 'lloret de mar'] },
	granada: { label: 'Granada', aliases: ['granada', 'motril', 'armilla'] },
	guadalajara: { label: 'Guadalajara', aliases: ['guadalajara', 'azuqueca de henares'] },
	huelva: { label: 'Huelva', aliases: ['huelva'] },
	huesca: { label: 'Huesca', aliases: ['huesca', 'monzon', 'jaca', 'barbastro'] },
	'illes-balears': {
		label: 'Illes Balears',
		aliases: [
			'illes balears',
			'islas baleares',
			'baleares',
			'balears',
			'balearic islands',
			'mallorca',
			'majorca',
			'palma',
			'palma de mallorca',
			'ibiza',
			'eivissa',
			'menorca',
			'minorca',
			'mahon',
			'mao',
			'manacor',
			'calvia',
			'llucmajor'
		]
	},
	jaen: { label: 'Jaén', aliases: ['jaen', 'linares', 'ubeda'] },
	'la-rioja': { label: 'La Rioja', aliases: ['la rioja', 'logrono', 'calahorra'] },
	'las-palmas': {
		label: 'Las Palmas',
		aliases: ['las palmas', 'las palmas de gran canaria', 'gran canaria', 'lanzarote', 'fuerteventura', 'arrecife', 'telde', 'puerto del rosario']
	},
	leon: { label: 'León', aliases: ['leon', 'ponferrada', 'san andres del rabanedo'] },
	lleida: { label: 'Lleida', aliases: ['lleida', 'lerida'] },
	lugo: { label: 'Lugo', aliases: ['lugo'] },
	madrid: {
		label: 'Madrid',
		aliases: [
			'madrid',
			'comunidad de madrid',
			'alcobendas',
			'la moraleja',
			'las rozas',
			'las rozas de madrid',
			'pozuelo',
			'pozuelo de alarcon',
			'aravaca',
			'tres cantos',
			'getafe',
			'leganes',
			'alcala de henares',
			'mostoles',
			'fuenlabrada',
			'alcorcon',
			'majadahonda',
			'boadilla',
			'boadilla del monte',
			'san sebastian de los reyes',
			'torrejon de ardoz',
			'rivas',
			'rivas vaciamadrid',
			'coslada',
			'san fernando de henares',
			'arganda del rey',
			'collado villalba',
			'villaviciosa de odon',
			'parla',
			'aranjuez',
			'valdemoro',
			'colmenar viejo'
		]
	},
	malaga: {
		label: 'Málaga',
		aliases: [
			'malaga',
			'marbella',
			'estepona',
			'fuengirola',
			'torremolinos',
			'benalmadena',
			'mijas',
			'velez malaga',
			'antequera',
			'rincon de la victoria',
			'alhaurin de la torre'
		]
	},
	melilla: { label: 'Melilla', aliases: ['melilla'] },
	murcia: { label: 'Murcia', aliases: ['murcia', 'region de murcia', 'cartagena', 'lorca', 'molina de segura'] },
	navarra: {
		label: 'Navarra',
		aliases: ['navarra', 'nafarroa', 'navarre', 'pamplona', 'iruna', 'tudela', 'burlada', 'baranain', 'zizur mayor']
	},
	ourense: { label: 'Ourense', aliases: ['ourense', 'orense'] },
	palencia: { label: 'Palencia', aliases: ['palencia'] },
	pontevedra: { label: 'Pontevedra', aliases: ['pontevedra', 'vigo', 'vilagarcia de arousa', 'redondela'] },
	salamanca: { label: 'Salamanca', aliases: ['salamanca', 'bejar'] },
	'santa-cruz-de-tenerife': {
		label: 'Santa Cruz de Tenerife',
		aliases: ['santa cruz de tenerife', 'tenerife', 'san cristobal de la laguna', 'la palma', 'la gomera', 'el hierro', 'adeje', 'arona', 'puerto de la cruz']
	},
	segovia: { label: 'Segovia', aliases: ['segovia'] },
	sevilla: {
		label: 'Sevilla',
		aliases: ['sevilla', 'seville', 'dos hermanas', 'alcala de guadaira', 'utrera', 'mairena del aljarafe', 'tomares', 'la rinconada', 'ecija']
	},
	soria: { label: 'Soria', aliases: ['soria'] },
	tarragona: { label: 'Tarragona', aliases: ['tarragona', 'reus', 'salou', 'tortosa', 'cambrils'] },
	teruel: { label: 'Teruel', aliases: ['teruel', 'alcaniz'] },
	toledo: { label: 'Toledo', aliases: ['toledo', 'talavera de la reina'] },
	valencia: {
		label: 'Valencia',
		aliases: ['valencia', 'paterna', 'gandia', 'torrent', 'sagunto', 'sagunt', 'burjassot', 'manises', 'mislata', 'alzira']
	},
	valladolid: { label: 'Valladolid', aliases: ['valladolid', 'laguna de duero', 'medina del campo'] },
	zamora: { label: 'Zamora', aliases: ['zamora'] },
	zaragoza: { label: 'Zaragoza', aliases: ['zaragoza', 'saragossa', 'calatayud', 'utebo'] }
} as const satisfies Record<string, Province>

export type ProvinceId = keyof typeof PROVINCES

export const PROVINCE_IDS = Object.keys(PROVINCES) as ProvinceId[]
