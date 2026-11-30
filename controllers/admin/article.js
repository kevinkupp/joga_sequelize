const Sequelize = require("sequelize");
const sequelize = new Sequelize('mysql://root:qwerty@localhost:3306/joga_sequelize');

const models = require('../../models')

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[character]));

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
                models.Article.findByPk(articleId),
                models.Author.findAll({
                    attributes: ['id', 'name'],
                    order: [['name', 'ASC']]
                })
            ]);

            if (!article) {
                return res.status(404).send('Article not found');
            }

            const selectedAuthorId = Number(article.author_id ?? article.AuthorId);
            const authorOptions = authors.map(author => `
                <option value="${author.id}"${author.id === selectedAuthorId ? ' selected' : ''}>
                    ${escapeHtml(author.name)}
                </option>
            `).join('');

            return res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Edit article</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 640px; margin: 24px auto; }
        .field { margin-bottom: 12px; }
        .field label { display: block; margin-bottom: 4px; }
        .field input, .field select, .field textarea { box-sizing: border-box; width: 320px; max-width: 100%; }
        .field textarea { height: 110px; }
    </style>
</head>
<body>
    <form method="post">
        <div class="field">
            <label for="name">Name</label>
            <input type="text" name="name" id="name" value="${escapeHtml(article.name)}">
        </div>

        <div class="field">
            <label for="slug">Slug</label>
            <input type="text" name="slug" id="slug" value="${escapeHtml(article.slug)}">
        </div>

        <div class="field">
            <label for="image">Image</label>
            <input type="text" name="image" id="image" value="${escapeHtml(article.image)}">
        </div>

        <div class="field">
            <label for="author">Author</label>
            <select name="author" id="author">${authorOptions}</select>
        </div>

        <div class="field">
            <label for="body">Body</label>
            <textarea name="body" id="body">${escapeHtml(article.body)}</textarea>
        </div>

        <button type="submit">Update</button>
    </form>

    <h2>Delete article</h2>
    <p>If you want to remove this article, use the button below.</p>
    <form method="post">
        <input type="hidden" name="action" value="delete">
        <button type="submit">Delete</button>
    </form>
</body>
</html>`);
        } catch (error) {
            return res.status(500).send(error.message);
        }
    }

    if (req.method !== 'POST') {
        res.set('Allow', 'GET, POST');
        return res.status(405).send('Method not allowed');
    }

    try {
        const article = await models.Article.findByPk(articleId);

        if (!article) {
            return res.status(404).send('Article not found');
        }

        if (req.body?.action === 'delete') {
            const deletedCount = await models.Article.destroy({
                where: { id: articleId }
            });
            if (deletedCount === 0) {
                return res.status(404).send('Article not found');
            }
            return res.status(200).send('Article deleted');
        }

        const { name, slug, image, body } = req.body || {};
        const authorId = Number(req.body?.author ?? req.body?.author_id);
        if (
            ![name, slug, image, body].every(value => typeof value === 'string' && value.trim()) ||
            !Number.isInteger(authorId) ||
            authorId <= 0
        ) {
            return res.status(400).send('Invalid article data');
        }

        const author = await models.Author.findByPk(authorId);
        if (!author) {
            return res.status(400).send('Author not found');
        }

        const [updatedCount] = await models.Article.update({
            name,
            slug,
            image,
            body,
            author_id: authorId
        }, {
            where: { id: articleId }
        });

        if (updatedCount === 0) {
            return res.status(404).send('Article not found');
        }

        return res.redirect(`/admin/article/edit/${articleId}`);
    } catch (error) {
        return res.status(500).send(error.message);
    }
};

module.exports = {
    createArticle,
    updateArticle
};