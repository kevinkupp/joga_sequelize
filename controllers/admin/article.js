const Sequelize = require("sequelize");
const sequelize = new Sequelize('mysql://root:qwerty@localhost:3306/joga_sequelize');

const models = require('../../models')

const createArticle = (req, res) => {
    let name = req.body.name;
    let slug = req.body.slug;
    let image = req.body.image;
    let body = req.body.body;

    const newArticle = models.Article.create({
        name: name,
        slug: slug,
        image: image,
        body: body,
        published: new Date().toISOString().slice(0, 19). replace('T', ' ')
    })
    .then(article => {
        console.log(article);
        return res.status(200).json({ message: 'New article is added' });
    })
    .catch (error => {
        return res.status(500).send( error.message );
    })
}

const updateArticle = async (req, res) => {
    const articleId = Number(req.params.id);
    if (!Number.isInteger(articleId) || articleId <= 0) {
        return res.status(400).send('Invalid article id');
    }

    if (req.method === 'GET') {
        try {
            const [article, authors] = await Promise.all([
                models.Article.findByPk(articleId, {
                    include: [{ model: models.Author }]
                }),
                models.Author.findAll({
                    attributes: ['id', 'name'],
                    order: [['name', 'ASC']]
                })
            ]);

            if (!article) {
                return res.status(404).send('Article not found');
            }

            return res.status(200).json({ article, authors });
        } catch (error) {
            return res.status(500).send(error.message);
        }
    }

    if (req.method !== 'POST') {
        res.set('Allow', 'GET, POST');
        return res.status(405).send('Method not allowed');
    }

    const { name, slug, image, body, published } = req.body || {};
    const authorId = Number(req.body?.author_id);
    const publishedDate = new Date(published);

    if (
        ![name, slug, image, body].every(value => typeof value === 'string' && value.trim()) ||
        !Number.isInteger(authorId) ||
        authorId <= 0 ||
        !published ||
        Number.isNaN(publishedDate.getTime())
    ) {
        return res.status(400).send('Invalid article data');
    }

    try {
        const [article, author] = await Promise.all([
            models.Article.findByPk(articleId),
            models.Author.findByPk(authorId)
        ]);

        if (!article) {
            return res.status(404).send('Article not found');
        }
        if (!author) {
            return res.status(400).send('Author not found');
        }

        const [updatedCount] = await models.Article.update({
            name,
            slug,
            image,
            body,
            published: publishedDate,
            author_id: authorId
        }, {
            where: { id: articleId }
        });

        if (updatedCount === 0) {
            return res.status(404).send('Article not found');
        }

        const updatedArticle = await models.Article.findByPk(articleId, {
            include: [{ model: models.Author }]
        });
        return res.status(200).json({ article: updatedArticle });
    } catch (error) {
        return res.status(500).send(error.message);
    }
};

module.exports = {
    createArticle,
    updateArticle
};