package tracker.pages;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Duration;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.util.DigestUtils;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/** Собранный трекер, который отдаёт сам Spring. Договор — в README.md, «Страницы» и «Доставка». */
@Configuration
class Pages implements WebMvcConfigurer {
    private static final String BUILD = "classpath:/static/";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // В имени хеш содержимого: файл с таким именем не изменится никогда, и спрашивать о нём больше незачем.
        registry.addResourceHandler("/{file:[\\w.-]+-[A-Z0-9]{8}\\.(?:js|css)}").addResourceLocations(BUILD)
            .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());

        // Остальное, и прежде всего index.html, хранить можно, но перед показом спросить, не изменилось ли.
        // Сравнивают содержимое, а не дату: после отката страница старше той, что помнит браузер, и по дате он получил бы 304.
        registry.addResourceHandler("/**").addResourceLocations(BUILD)
            .setCacheControl(CacheControl.noCache()).setUseLastModified(false).setEtagGenerator(Pages::fingerprint)
            .resourceChain(true).addResolver(new PathResourceResolver() {
            /** /issues/ISS-032 знает только маршрутизатор Angular. Файла и адреса API, которых нет, это не касается: там нужен честный 404. */
            @Override
            protected Resource getResource(String path, Resource location) throws IOException {
                Resource file = super.getResource(path, location);
                return file != null || path.startsWith("api/") || path.contains(".") ? file : super.getResource("index.html", location);
            }
        });
    }

    private static String fingerprint(Resource file) {
        try { return DigestUtils.md5DigestAsHex(file.getContentAsByteArray()); } catch (IOException error) { throw new UncheckedIOException(error); }
    }
}
